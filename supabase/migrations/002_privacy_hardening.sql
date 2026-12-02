-- Privacy hardening migration for already-provisioned databases.
-- Ensures private visitors never reveal display_name or player_id in pet_activities
-- via either direct SQL/PostgREST SELECT queries or RPC responses.

-- 1. Backfill / anonymize any existing visitor activity rows whose actor is private or deleted
update public.pet_activities pa
set actor_id = null,
    actor_player_id = 'PRIVATE',
    actor_name = 'Private visitor',
    summary = case pa.action
      when 'visit_pat' then 'A private visitor gave ' || pt.name || ' a friendly headpat'
      when 'visit_treat' then 'A private visitor left ' || pt.name || ' a pocket treat'
      else 'A private visitor interacted with ' || pt.name
    end
from public.pets pt
where pt.id = pa.pet_id
  and pa.is_visitor = true
  and (
    pa.actor_id is null
    or not exists 
      select 1
      from public.profiles ap
      where ap.id = pa.actor_id
        and ap.is_public = true
    )
  )
  and (
    pa.actor_id is not null
    or pa.actor_player_id <> 'PRIVATE'
    or pa.actor_name <> 'Private visitor'
  );

-- 2. Tighten pet_activities RLS policy so direct queries cannot read unmasked rows from private visitors
drop policy if exists "activities_select_own_or_public" on public.pet_activities;

create policy "activities_select_own_or_public"
  on public.pet_activities for select to authenticated
  using (
    exists (
      select 1
      from public.pets pt
      join public.profiles p on p.id = pt.owner_id
      where pt.id = pet_activities.pet_id
        and (p.id = auth.uid() or p.is_public = true)
    )
    and (
      not pet_activities.is_visitor
      or pet_activities.actor_id is null
      or pet_activities.actor_id = auth.uid()
      or exists (
        select 1
        from public.profiles actor_p
        where actor_p.id = pet_activities.actor_id
          and actor_p.is_public = true
      )
    )
  );

-- 3. Update settings RPC to anonymize prior visitor activity when switching to private
create or replace function public.update_my_settings(
  p_display_name text,
  p_pet_name text,
  p_is_public boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  clean_display text := trim(coalesce(p_display_name, ''));
  clean_pet text := trim(coalesce(p_pet_name, ''));
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;
  if char_length(clean_display) < 2 or char_length(clean_display) > 24 then
    raise exception 'Display name must be between 2 and 24 characters';
  end if;
  if char_length(clean_pet) < 1 or char_length(clean_pet) > 24 then
    raise exception 'Pet name must be between 1 and 24 characters';
  end if;

  update public.profiles
  set display_name = clean_display,
      is_public = coalesce(p_is_public, true),
      updated_at = now()
  where id = uid;

  update public.pets
  set name = clean_pet
  where owner_id = uid;

  if not coalesce(p_is_public, true) then
    update public.pet_activities pa
    set actor_id = null,
        actor_player_id = 'PRIVATE',
        actor_name = 'Private visitor',
        summary = case pa.action
          when 'visit_pat' then 'A private visitor gave ' || pt.name || ' a friendly headpat'
          when 'visit_treat' then 'A private visitor left ' || pt.name || ' a pocket treat'
          else 'A private visitor interacted with ' || pt.name
        end
    from public.pets pt
    where pt.id = pa.pet_id
      and pa.actor_id = uid
      and pa.is_visitor = true;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

-- 4. Update visitor action RPC to store generic attribution when visitor is private
create or replace function public.perform_visitor_action(
  p_target_player_id text,
  p_action_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_now timestamptz := now();
  v_norm_target text := public.normalize_player_id(p_target_player_id);
  v_visitor public.profiles%rowtype;
  v_owner public.profiles%rowtype;
  v_pet public.pets%rowtype;
  v_cooldown_until timestamptz;
  v_hunger_delta integer;
  v_happiness_delta integer;
  v_xp_gain integer;
  v_cooldown_sec integer;
  v_reaction_msg text;
  v_summary text;
  v_decayed record;
  v_prev_level integer;
  v_next_xp integer;
  v_next_level integer;
  v_next_hunger integer;
  v_next_happiness integer;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  if p_action_id not in ('visit_pat', 'visit_treat') then
    raise exception 'Invalid visitor action';
  end if;

  select * into v_visitor from public.profiles where id = uid;
  select * into v_owner from public.profiles where player_id = v_norm_target;

  if v_visitor.id is null then
    raise exception 'Visitor profile not found';
  end if;
  if v_owner.id is null then
    return jsonb_build_object('ok', false, 'reason', 'Target player not found.');
  end if;
  if v_owner.id = uid then
    return jsonb_build_object('ok', false, 'reason', 'Use owner care actions on your own pet!');
  end if;
  if not v_owner.is_public then
    return jsonb_build_object('ok', false, 'reason', 'This pet profile is private.');
  end if;

  select * into v_pet from public.pets where owner_id = v_owner.id for update;
  if v_pet.id is null then
    return jsonb_build_object('ok', false, 'reason', 'Target pet not found.');
  end if;

  select expires_at into v_cooldown_until
  from public.action_cooldowns
  where pet_id = v_pet.id and actor_id = uid and action_id = p_action_id;

  if v_cooldown_until is not null and v_cooldown_until > v_now then
    return jsonb_build_object(
      'ok', false,
      'reason', 'Please wait before repeating this visitor action.',
      'cooldown_remaining_ms', ceil(extract(epoch from (v_cooldown_until - v_now)) * 1000)::integer
    );
  end if;

  case p_action_id
    when 'visit_pat' then
      v_hunger_delta := 0; v_happiness_delta := 8; v_xp_gain := 6; v_cooldown_sec := 60;
      v_reaction_msg := 'Loved your gentle headpat!';
      v_summary := case
        when v_visitor.is_public then
          v_visitor.display_name || ' (' || v_visitor.player_id || ') gave ' || v_pet.name || ' a friendly headpat'
        else
          'A private visitor gave ' || v_pet.name || ' a friendly headpat'
      end;
    when 'visit_treat' then
      v_hunger_delta := 12; v_happiness_delta := 6; v_xp_gain := 6; v_cooldown_sec := 90;
      v_reaction_msg := 'Munched your thoughtful treat right away!';
      v_summary := case
        when v_visitor.is_public then
          v_visitor.display_name || ' (' || v_visitor.player_id || ') left ' || v_pet.name || ' a pocket treat'
        else
          'A private visitor left ' || v_pet.name || ' a pocket treat'
      end;
  end case;

  select * into v_decayed from public.apply_pet_decay(v_pet.hunger, v_pet.happiness, v_pet.last_updated_at, v_now);

  v_prev_level := public.calculate_level_from_xp(v_pet.xp);
  v_next_xp := v_pet.xp + v_xp_gain;
  v_next_level := public.calculate_level_from_xp(v_next_xp);
  v_next_hunger := greatest(10, least(100, v_decayed.hunger + v_hunger_delta));
  v_next_happiness := greatest(25, least(100, v_decayed.happiness + v_happiness_delta));

  update public.pets
  set hunger = v_next_hunger,
      happiness = v_next_happiness,
      xp = v_next_xp,
      last_updated_at = v_now,
      recent_reaction_mood = 'happy',
      recent_reaction_message = v_reaction_msg,
      recent_reaction_expires_at = v_now + interval '4.5 seconds'
  where id = v_pet.id;

  insert into public.action_cooldowns (pet_id, actor_id, action_id, expires_at)
  values (v_pet.id, uid, p_action_id, v_now + make_interval(secs => v_cooldown_sec))
  on conflict (pet_id, actor_id, action_id)
  do update set expires_at = excluded.expires_at;

  insert into public.pet_activities (
    pet_id, actor_id, actor_player_id, actor_name, is_visitor, action, summary, xp_delta
  )
  values (
    v_pet.id,
    case when v_visitor.is_public then uid else null end,
    case when v_visitor.is_public then v_visitor.player_id else 'PRIVATE' end,
    case when v_visitor.is_public then v_visitor.display_name else 'Private visitor' end,
    true,
    p_action_id,
    v_summary,
    v_xp_gain
  );

  return jsonb_build_object(
    'ok', true,
    'leveled_up_to', case when v_next_level > v_prev_level then v_next_level else null end
  );
end;
$$;

-- 5. Update dashboard and visit RPCs to mask private visitor attribution in responses
create or replace function public.get_my_dashboard()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_now timestamptz := now();
  v_profile public.profiles%rowtype;
  v_pet public.pets%rowtype;
  v_decayed record;
  v_cooldowns jsonb := '{}'::jsonb;
  v_activities jsonb := '[]'::jsonb;
  v_friend_ids jsonb := '[]'::jsonb;
  c record;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_profile from public.profiles where id = uid;
  if v_profile.id is null then
    return jsonb_build_object('exists', false);
  end if;

  select * into v_pet from public.pets where owner_id = uid;
  select * into v_decayed from public.apply_pet_decay(v_pet.hunger, v_pet.happiness, v_pet.last_updated_at, v_now);

  for c in
    select action_id, floor(extract(epoch from expires_at) * 1000)::bigint as expires_ms
    from public.action_cooldowns
    where pet_id = v_pet.id and actor_id = uid and expires_at > v_now
  loop
    v_cooldowns := v_cooldowns || jsonb_build_object(c.action_id, c.expires_ms);
  end loop;

  select coalesce(jsonb_agg(item), '[]'::jsonb) into v_activities
  from (
    select jsonb_build_object(
      'id', a.id::text,
      'timestamp', floor(extract(epoch from a.created_at) * 1000)::bigint,
      'actorId', case
        when a.is_visitor and (a.actor_id is null or coalesce(ap.is_public, false) = false) then 'PRIVATE'
        else a.actor_player_id
      end,
      'actorName', case
        when a.is_visitor and (a.actor_id is null or coalesce(ap.is_public, false) = false) then 'Private visitor'
        else a.actor_name
      end,
      'isVisitor', a.is_visitor,
      'action', a.action,
      'summary', case
        when a.is_visitor and (a.actor_id is null or coalesce(ap.is_public, false) = false) then
          case a.action
            when 'visit_pat' then 'A private visitor gave ' || v_pet.name || ' a friendly headpat'
            when 'visit_treat' then 'A private visitor left ' || v_pet.name || ' a pocket treat'
            else 'A private visitor interacted with ' || v_pet.name
          end
        else a.summary
      end,
      'xpDelta', a.xp_delta
    ) as item
    from public.pet_activities a
    left join public.profiles ap on ap.id = a.actor_id
    where a.pet_id = v_pet.id
    order by a.created_at desc
    limit 40
  ) sub;

  select coalesce(jsonb_agg(p.player_id order by f.created_at desc), '[]'::jsonb) into v_friend_ids
  from public.friends f
  join public.profiles p on p.id = f.friend_id
  where f.user_id = uid;

  return jsonb_build_object(
    'exists', true,
    'profile', jsonb_build_object(
      'id', v_profile.player_id,
      'displayName', v_profile.display_name,
      'isPublic', v_profile.is_public,
      'friendIds', v_friend_ids,
      'pet', jsonb_build_object(
        'name', v_pet.name,
        'species', v_pet.species,
        'hunger', v_decayed.hunger,
        'happiness', v_decayed.happiness,
        'xp', v_pet.xp,
        'adoptedAt', floor(extract(epoch from v_pet.adopted_at) * 1000)::bigint,
        'lastUpdatedAt', floor(extract(epoch from v_decayed.last_updated_at) * 1000)::bigint,
        'ownerCooldowns', v_cooldowns,
        'visitorCooldowns', '{}'::jsonb,
        'recentReaction', case
          when v_pet.recent_reaction_expires_at is not null and v_pet.recent_reaction_expires_at > v_now then
            jsonb_build_object(
              'mood', v_pet.recent_reaction_mood,
              'message', v_pet.recent_reaction_message,
              'expiresAt', floor(extract(epoch from v_pet.recent_reaction_expires_at) * 1000)::bigint
            )
          else null
        end,
        'activityHistory', v_activities
      )
    )
  );
end;
$$;

create or replace function public.get_visit_profile(p_player_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_now timestamptz := now();
  v_norm text := public.normalize_player_id(p_player_id);
  v_caller_player_id text;
  v_profile public.profiles%rowtype;
  v_pet public.pets%rowtype;
  v_decayed record;
  v_visitor_cooldowns jsonb := '{}'::jsonb;
  v_activities jsonb := '[]'::jsonb;
  c record;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select player_id into v_caller_player_id from public.profiles where id = uid;
  select * into v_profile from public.profiles where player_id = v_norm;

  if v_profile.id is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  if not v_profile.is_public and v_profile.id <> uid then
    return jsonb_build_object('status', 'private', 'playerId', v_profile.player_id);
  end if;

  select * into v_pet from public.pets where owner_id = v_profile.id;
  if v_pet.id is null then
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into v_decayed from public.apply_pet_decay(v_pet.hunger, v_pet.happiness, v_pet.last_updated_at, v_now);

  if v_caller_player_id is not null then
    for c in
      select action_id, floor(extract(epoch from expires_at) * 1000)::bigint as expires_ms
      from public.action_cooldowns
      where pet_id = v_pet.id and actor_id = uid and expires_at > v_now
    loop
      v_visitor_cooldowns := v_visitor_cooldowns || jsonb_build_object(c.action_id, c.expires_ms);
    end loop;
  end if;

  select coalesce(jsonb_agg(item), '[]'::jsonb) into v_activities
  from (
    select jsonb_build_object(
      'id', a.id::text,
      'timestamp', floor(extract(epoch from a.created_at) * 1000)::bigint,
      'actorId', case
        when a.is_visitor and (a.actor_id is null or coalesce(ap.is_public, false) = false) then 'PRIVATE'
        else a.actor_player_id
      end,
      'actorName', case
        when a.is_visitor and (a.actor_id is null or coalesce(ap.is_public, false) = false) then 'Private visitor'
        else a.actor_name
      end,
      'isVisitor', a.is_visitor,
      'action', a.action,
      'summary', case
        when a.is_visitor and (a.actor_id is null or coalesce(ap.is_public, false) = false) then
          case a.action
            when 'visit_pat' then 'A private visitor gave ' || v_pet.name || ' a friendly headpat'
            when 'visit_treat' then 'A private visitor left ' || v_pet.name || ' a pocket treat'
            else 'A private visitor interacted with ' || v_pet.name
          end
        else a.summary
      end,
      'xpDelta', a.xp_delta
    ) as item
    from public.pet_activities a
    left join public.profiles ap on ap.id = a.actor_id
    where a.pet_id = v_pet.id
    order by a.created_at desc
    limit 40
  ) sub;

  return jsonb_build_object(
    'status', 'found',
    'profile', jsonb_build_object(
      'id', v_profile.player_id,
      'displayName', v_profile.display_name,
      'isPublic', v_profile.is_public,
      'friendIds', '[]'::jsonb,
      'pet', jsonb_build_object(
        'name', v_pet.name,
        'species', v_pet.species,
        'hunger', v_decayed.hunger,
        'happiness', v_decayed.happiness,
        'xp', v_pet.xp,
        'adoptedAt', floor(extract(epoch from v_pet.adopted_at) * 1000)::bigint,
        'lastUpdatedAt', floor(extract(epoch from v_decayed.last_updated_at) * 1000)::bigint,
        'ownerCooldowns', '{}'::jsonb,
        'visitorCooldowns', case
          when v_caller_player_id is not null then jsonb_build_object(v_caller_player_id, v_visitor_cooldowns)
          else '{}'::jsonb
        end,
        'recentReaction', case
          when v_pet.recent_reaction_expires_at is not null and v_pet.recent_reaction_expires_at > v_now then
            jsonb_build_object(
              'mood', v_pet.recent_reaction_mood,
              'message', v_pet.recent_reaction_message,
              'expiresAt', floor(extract(epoch from v_pet.recent_reaction_expires_at) * 1000)::bigint
            )
          else null
        end,
        'activityHistory', v_activities
      )
    )
  );
end;
$$;

-- Ensure execute grants remain restricted to authenticated users on rerun
revoke all on function public.update_my_settings(text, text, boolean) from public;
revoke all on function public.perform_visitor_action(text, text) from public;
revoke all on function public.get_my_dashboard() from public;
revoke all on function public.get_visit_profile(text) from public;

grant execute on function public.update_my_settings(text, text, boolean) to authenticated;
grant execute on function public.perform_visitor_action(text, text) to authenticated;
grant execute on function public.get_my_dashboard() to authenticated;
grant execute on function public.get_visit_profile(text) to authenticated;
