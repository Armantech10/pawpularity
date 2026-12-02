-- Pawpularity Supabase Schema, RLS Policies, and Server-Enforced Game Rules
-- Run this migration in your Supabase SQL Editor or via `supabase db push`.

create extension if not exists pgcrypto;

-- 1. Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  player_id text not null unique check (player_id ~ '^PAW-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$'),
  display_name text not null check (char_length(trim(display_name)) between 2 and 24),
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 24),
  species text not null check (species in ('cat', 'dog', 'fox', 'bunny')),
  hunger integer not null default 82 check (hunger between 10 and 100),
  happiness integer not null default 84 check (happiness between 25 and 100),
  xp integer not null default 0 check (xp >= 0),
  adopted_at timestamptz not null default now(),
  last_updated_at timestamptz not null default now(),
  recent_reaction_mood text check (recent_reaction_mood in ('idle', 'happy', 'hungry', 'playing')),
  recent_reaction_message text,
  recent_reaction_expires_at timestamptz
);

create table if not exists public.friends (
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create table if not exists public.action_cooldowns (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  action_id text not null check (action_id in ('feed', 'pet', 'play', 'groom', 'visit_pat', 'visit_treat')),
  expires_at timestamptz not null,
  unique (pet_id, actor_id, action_id)
);

create table if not exists public.pet_activities (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_player_id text not null,
  actor_name text not null,
  is_visitor boolean not null default false,
  action text not null check (action in ('feed', 'pet', 'play', 'groom', 'visit_pat', 'visit_treat', 'adopt', 'milestone')),
  summary text not null,
  xp_delta integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_player_id on public.profiles(player_id);
create index if not exists idx_pet_activities_pet_created on public.pet_activities(pet_id, created_at desc);
create index if not exists idx_action_cooldowns_actor on public.action_cooldowns(actor_id, pet_id);

-- 2. Row Level Security
alter table public.profiles enable row level security;
alter table public.pets enable row level security;
alter table public.friends enable row level security;
alter table public.action_cooldowns enable row level security;
alter table public.pet_activities enable row level security;

-- Revoke direct mutations on server-managed game tables
revoke all on public.profiles from anon;
revoke all on public.pets from anon;
revoke all on public.friends from anon;
revoke all on public.action_cooldowns from anon;
revoke all on public.pet_activities from anon;

revoke insert, update, delete on public.profiles from authenticated;
revoke insert, update, delete on public.pets from authenticated;
revoke insert, update, delete on public.action_cooldowns from authenticated;
revoke insert, update, delete on public.pet_activities from authenticated;
revoke update on public.friends from authenticated;

grant select on public.profiles to authenticated;
grant select on public.pets to authenticated;
grant select, insert, delete on public.friends to authenticated;
grant select on public.action_cooldowns to authenticated;
grant select on public.pet_activities to authenticated;

create policy "profiles_select_own_or_public"
  on public.profiles for select to authenticated
  using (auth.uid() = id or is_public = true);

create policy "pets_select_own_or_public"
  on public.pets for select to authenticated
  using (
    owner_id = auth.uid()
    or exists (
      select 1 from public.profiles p
      where p.id = pets.owner_id and p.is_public = true
    )
  );

create policy "friends_select_own"
  on public.friends for select to authenticated
  using (auth.uid() = user_id);

create policy "friends_insert_own_public"
  on public.friends for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.profiles p
      where p.id = friend_id and p.is_public = true
    )
  );

create policy "friends_delete_own"
  on public.friends for delete to authenticated
  using (auth.uid() = user_id);

create policy "cooldowns_select_own"
  on public.action_cooldowns for select to authenticated
  using (auth.uid() = actor_id);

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

-- 3. Server Helper Functions
create or replace function public.normalize_player_id(raw_id text)
returns text
language plpgsql
immutable
as $$
declare
  cleaned text := upper(regexp_replace(coalesce(trim(raw_id), ''), '\s+', '', 'g'));
begin
  if cleaned = '' then
    return '';
  end if;
  if cleaned like 'PAW-%' then
    return cleaned;
  end if;
  if cleaned like 'PAW%' and char_length(cleaned) = 7 then
    return 'PAW-' || substring(cleaned from 4);
  end if;
  if cleaned ~ '^[A-Z0-9]{4}$' then
    return 'PAW-' || cleaned;
  end if;
  return cleaned;
end;
$$;

create or replace function public.generate_unique_player_id()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  alphabet_len constant integer := char_length(alphabet);
  candidate text;
  suffix text;
  i integer;
  attempt integer;
begin
  for attempt in 1..200 loop
    suffix := '';
    for i in 1..4 loop
      suffix := suffix || substr(alphabet, 1 + floor(random() * alphabet_len)::integer, 1);
    end loop;
    candidate := 'PAW-' || suffix;
    if not exists (select 1 from public.profiles where player_id = candidate) then
      return candidate;
    end if;
  end loop;
  raise exception 'Unable to allocate unique player ID';
end;
$$;

create or replace function public.calculate_level_from_xp(p_xp integer)
returns integer
language plpgsql
immutable
as $$
declare
  safe_xp integer := greatest(0, coalesce(p_xp, 0));
  lvl integer := 1;
  threshold integer := 0;
begin
  loop
    threshold := threshold + 40 + (lvl - 1) * 20;
    exit when safe_xp < threshold;
    lvl := lvl + 1;
  end loop;
  return lvl;
end;
$$;

create or replace function public.apply_pet_decay(
  p_hunger integer,
  p_happiness integer,
  p_last_updated timestamptz,
  p_now timestamptz
)
returns table(hunger integer, happiness integer, last_updated_at timestamptz)
language plpgsql
immutable
as $$
declare
  elapsed_sec numeric := greatest(0, extract(epoch from (p_now - p_last_updated)));
  hunger_steps integer := floor(elapsed_sec / 300); -- 1 per 5 minutes
  happiness_steps integer := floor(elapsed_sec / 720); -- 1 per 12 minutes
  rem_sec numeric := elapsed_sec - (hunger_steps * 300);
begin
  hunger := greatest(10, least(100, p_hunger - hunger_steps));
  happiness := greatest(25, least(100, p_happiness - happiness_steps));
  if hunger_steps > 0 then
    last_updated_at := p_now - make_interval(secs => rem_sec::double precision);
  else
    last_updated_at := p_last_updated;
  end if;
  return next;
end;
$$;

-- 4. Client RPCs
create or replace function public.create_player_and_pet(
  p_display_name text,
  p_pet_name text,
  p_species text,
  p_is_public boolean default true,
  p_seed_xp integer default 0,
  p_seed_hunger integer default 82,
  p_seed_happiness integer default 84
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
  new_player_id text;
  new_pet_id uuid;
  safe_xp integer := greatest(0, least(5000, coalesce(p_seed_xp, 0)));
  safe_hunger integer := greatest(10, least(100, coalesce(p_seed_hunger, 82)));
  safe_happiness integer := greatest(25, least(100, coalesce(p_seed_happiness, 84)));
  species_label text;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  if exists (select 1 from public.profiles where id = uid) then
    raise exception 'Player profile already exists';
  end if;

  if char_length(clean_display) < 2 or char_length(clean_display) > 24 then
    raise exception 'Display name must be between 2 and 24 characters';
  end if;

  if char_length(clean_pet) < 1 or char_length(clean_pet) > 24 then
    raise exception 'Pet name must be between 1 and 24 characters';
  end if;

  if p_species not in ('cat', 'dog', 'fox', 'bunny') then
    raise exception 'Invalid pet species';
  end if;

  species_label := case p_species
    when 'cat' then 'Mochi Cat'
    when 'dog' then 'Biscuit Pup'
    when 'fox' then 'Pip Fox'
    else 'Clover Bunny'
  end;

  new_player_id := public.generate_unique_player_id();

  insert into public.profiles (id, player_id, display_name, is_public)
  values (uid, new_player_id, clean_display, coalesce(p_is_public, true));

  insert into public.pets (
    owner_id, name, species, hunger, happiness, xp,
    recent_reaction_mood, recent_reaction_message, recent_reaction_expires_at
  )
  values (
    uid, clean_pet, p_species, safe_hunger, safe_happiness, safe_xp,
    'happy', clean_pet || ' is thrilled to meet you, ' || clean_display || '!', now() + interval '4.5 seconds'
  )
  returning id into new_pet_id;

  insert into public.pet_activities (
    pet_id, actor_id, actor_player_id, actor_name, is_visitor, action, summary, xp_delta
  )
  values (
    new_pet_id, uid, new_player_id, clean_display, false, 'adopt',
    clean_display || ' adopted ' || clean_pet || ' the ' || species_label || '!', 0
  );

  return jsonb_build_object(
    'id', uid,
    'player_id', new_player_id
  );
end;
$$;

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

create or replace function public.perform_owner_action(p_action_id text)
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
  v_cooldown_until timestamptz;
  v_hunger_delta integer;
  v_happiness_delta integer;
  v_xp_gain integer;
  v_cooldown_sec integer;
  v_reaction_mood text;
  v_reaction_msg text;
  v_summary text;
  v_decayed record;
  v_prev_level integer;
  v_next_xp integer;
  v_next_level integer;
  v_next_hunger integer;
  v_next_happiness integer;
  v_unlocked jsonb := '[]'::jsonb;
  m record;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  if p_action_id not in ('feed', 'pet', 'play', 'groom') then
    raise exception 'Invalid owner action';
  end if;

  select * into v_profile from public.profiles where id = uid;
  select * into v_pet from public.pets where owner_id = uid for update;

  if v_profile.id is null or v_pet.id is null then
    raise exception 'Player profile or pet not found';
  end if;

  select expires_at into v_cooldown_until
  from public.action_cooldowns
  where pet_id = v_pet.id and actor_id = uid and action_id = p_action_id;

  if v_cooldown_until is not null and v_cooldown_until > v_now then
    return jsonb_build_object(
      'ok', false,
      'reason', 'Action is resting on cooldown.',
      'cooldown_remaining_ms', ceil(extract(epoch from (v_cooldown_until - v_now)) * 1000)::integer
    );
  end if;

  case p_action_id
    when 'feed' then
      v_hunger_delta := 28; v_happiness_delta := 6; v_xp_gain := 12; v_cooldown_sec := 20;
      v_reaction_mood := 'happy';
      v_reaction_msg := 'Crunching happily on tasty kibble!';
      v_summary := v_profile.display_name || ' served ' || v_pet.name || ' a warm meal';
    when 'pet' then
      v_hunger_delta := 0; v_happiness_delta := 16; v_xp_gain := 10; v_cooldown_sec := 10;
      v_reaction_mood := 'happy';
      v_reaction_msg := 'Leaning right into your hand!';
      v_summary := v_profile.display_name || ' gave ' || v_pet.name || ' cozy scritches';
    when 'play' then
      v_hunger_delta := -6; v_happiness_delta := 22; v_xp_gain := 16; v_cooldown_sec := 25;
      v_reaction_mood := 'playing';
      v_reaction_msg := 'Full zoomies across the rug!';
      v_summary := v_profile.display_name || ' played a lively game with ' || v_pet.name;
    when 'groom' then
      v_hunger_delta := 0; v_happiness_delta := 14; v_xp_gain := 14; v_cooldown_sec := 30;
      v_reaction_mood := 'happy';
      v_reaction_msg := 'Fluffy, brushed, and sparkling clean!';
      v_summary := v_profile.display_name || ' brushed ' || v_pet.name || '''s coat';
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
      recent_reaction_mood = v_reaction_mood,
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
    v_pet.id, uid, v_profile.player_id, v_profile.display_name, false, p_action_id, v_summary, v_xp_gain
  );

  for m in
    select * from (values
      ('best-buds', 2, 'Best Buds', '💛'),
      ('snack-connoisseur', 3, 'Snack Connoisseur', '🍪'),
      ('neighborhood-sweetheart', 5, 'Neighborhood Sweetheart', '🌸'),
      ('sunshine-companion', 7, 'Sunshine Companion', '☀️'),
      ('pawpular-legend', 10, 'Pawpular Legend', '👑')
    ) as milestones(id, lvl, title, badge)
    where lvl > v_prev_level and lvl <= v_next_level
  loop
    insert into public.pet_activities (
      pet_id, actor_id, actor_player_id, actor_name, is_visitor, action, summary, xp_delta
    )
    values (
      v_pet.id, uid, v_profile.player_id, v_profile.display_name, false, 'milestone',
      'Reached Level ' || v_next_level || ' and unlocked "' || m.title || '" ' || m.badge, 0
    );
    v_unlocked := v_unlocked || jsonb_build_array(jsonb_build_object('id', m.id, 'title', m.title, 'badge', m.badge, 'levelRequired', m.lvl));
  end loop;

  return jsonb_build_object(
    'ok', true,
    'leveled_up_to', case when v_next_level > v_prev_level then v_next_level else null end,
    'unlocked_milestones', v_unlocked
  );
end;
$$;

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

create or replace function public.lookup_player_by_id(p_player_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_norm text := public.normalize_player_id(p_player_id);
  v_profile public.profiles%rowtype;
  v_pet public.pets%rowtype;
  v_decayed record;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  if v_norm = '' then
    return jsonb_build_object('status', 'not_found', 'query_id', '');
  end if;

  select * into v_profile from public.profiles where player_id = v_norm;
  if v_profile.id is null then
    return jsonb_build_object('status', 'not_found', 'query_id', v_norm);
  end if;

  if v_profile.id = uid then
    return jsonb_build_object('status', 'self', 'player_id', v_profile.player_id);
  end if;

  if not v_profile.is_public then
    -- Respect privacy: do not expose display name, pet details, or email
    return jsonb_build_object('status', 'private', 'player_id', v_profile.player_id);
  end if;

  select * into v_pet from public.pets where owner_id = v_profile.id;
  if v_pet.id is null then
    return jsonb_build_object('status', 'not_found', 'query_id', v_norm);
  end if;

  select * into v_decayed from public.apply_pet_decay(v_pet.hunger, v_pet.happiness, v_pet.last_updated_at, now());

  return jsonb_build_object(
    'status', 'found',
    'profile', jsonb_build_object(
      'id', v_profile.player_id,
      'displayName', v_profile.display_name,
      'isPublic', v_profile.is_public,
      'pet', jsonb_build_object(
        'name', v_pet.name,
        'species', v_pet.species,
        'hunger', v_decayed.hunger,
        'happiness', v_decayed.happiness,
        'xp', v_pet.xp,
        'adoptedAt', floor(extract(epoch from v_pet.adopted_at) * 1000)::bigint,
        'lastUpdatedAt', floor(extract(epoch from v_decayed.last_updated_at) * 1000)::bigint
      )
    )
  );
end;
$$;

create or replace function public.add_friend_by_player_id(p_player_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_norm text := public.normalize_player_id(p_player_id);
  v_target public.profiles%rowtype;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_target from public.profiles where player_id = v_norm;
  if v_target.id is null then
    raise exception 'Player not found';
  end if;
  if v_target.id = uid then
    raise exception 'Cannot add yourself as a friend';
  end if;
  if not v_target.is_public then
    raise exception 'Cannot add a private profile';
  end if;

  insert into public.friends (user_id, friend_id)
  values (uid, v_target.id)
  on conflict do nothing;

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.remove_friend_by_player_id(p_player_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_norm text := public.normalize_player_id(p_player_id);
  v_target_id uuid;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  select id into v_target_id from public.profiles where player_id = v_norm;
  if v_target_id is not null then
    delete from public.friends where user_id = uid and friend_id = v_target_id;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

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

create or replace function public.get_my_friends()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_now timestamptz := now();
  v_result jsonb := '[]'::jsonb;
  r record;
  v_decayed record;
begin
  if uid is null then
    raise exception 'Authentication required';
  end if;

  for r in
    select p.player_id, p.display_name, p.is_public,
           pt.name as pet_name, pt.species, pt.hunger, pt.happiness, pt.xp, pt.adopted_at, pt.last_updated_at
    from public.friends f
    join public.profiles p on p.id = f.friend_id
    left join public.pets pt on pt.owner_id = p.id
    where f.user_id = uid
    order by f.created_at desc
  loop
    if not r.is_public or r.pet_name is null then
      v_result := v_result || jsonb_build_array(jsonb_build_object(
        'id', r.player_id,
        'isPublic', false
      ));
    else
      select * into v_decayed from public.apply_pet_decay(r.hunger, r.happiness, r.last_updated_at, v_now);
      v_result := v_result || jsonb_build_array(jsonb_build_object(
        'id', r.player_id,
        'displayName', r.display_name,
        'isPublic', true,
        'pet', jsonb_build_object(
          'name', r.pet_name,
          'species', r.species,
          'hunger', v_decayed.hunger,
          'happiness', v_decayed.happiness,
          'xp', r.xp,
          'adoptedAt', floor(extract(epoch from r.adopted_at) * 1000)::bigint,
          'lastUpdatedAt', floor(extract(epoch from v_decayed.last_updated_at) * 1000)::bigint
        )
      ));
    end if;
  end loop;

  return v_result;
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

-- Restrict RPC execution to authenticated users
revoke all on function public.generate_unique_player_id() from public;
revoke all on function public.create_player_and_pet(text, text, text, boolean, integer, integer, integer) from public;
revoke all on function public.update_my_settings(text, text, boolean) from public;
revoke all on function public.perform_owner_action(text) from public;
revoke all on function public.perform_visitor_action(text, text) from public;
revoke all on function public.lookup_player_by_id(text) from public;
revoke all on function public.add_friend_by_player_id(text) from public;
revoke all on function public.remove_friend_by_player_id(text) from public;
revoke all on function public.get_my_dashboard() from public;
revoke all on function public.get_my_friends() from public;
revoke all on function public.get_visit_profile(text) from public;

grant execute on function public.create_player_and_pet(text, text, text, boolean, integer, integer, integer) to authenticated;
grant execute on function public.update_my_settings(text, text, boolean) to authenticated;
grant execute on function public.perform_owner_action(text) to authenticated;
grant execute on function public.perform_visitor_action(text, text) to authenticated;
grant execute on function public.lookup_player_by_id(text) to authenticated;
grant execute on function public.add_friend_by_player_id(text) to authenticated;
grant execute on function public.remove_friend_by_player_id(text) to authenticated;
grant execute on function public.get_my_dashboard() to authenticated;
grant execute on function public.get_my_friends() to authenticated;
grant execute on function public.get_visit_profile(text) to authenticated;
