import type {
  MilestoneDefinition,
  OwnerActionId,
  PetSpecies,
  PlayerProfile,
  VisitorActionId,
} from '../game/types';
import { supabase } from '../lib/supabase';

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured in this environment.');
  }
  return supabase;
}

export interface FriendSummary {
  id: string;
  isPublic: boolean;
  displayName?: string;
  pet?: {
    name: string;
    species: PetSpecies;
    hunger: number;
    happiness: number;
    xp: number;
    adoptedAt: number;
    lastUpdatedAt: number;
  };
}

export type OnlineLookupResponse =
  | { status: 'not_found'; query_id: string }
  | { status: 'self'; player_id: string }
  | { status: 'private'; player_id: string }
  | { status: 'found'; profile: FriendSummary };

export type OnlineVisitResponse =
  | { status: 'not_found' }
  | { status: 'private'; playerId: string }
  | { status: 'found'; profile: PlayerProfile };

export interface OnlineActionResponse {
  ok: boolean;
  reason?: string;
  cooldown_remaining_ms?: number;
  leveled_up_to?: number | null;
  unlocked_milestones?: MilestoneDefinition[];
}

export async function signUpWithEmail(email: string, password: string) {
  const client = requireClient();
  return client.auth.signUp({ email, password });
}

export async function signInWithEmail(email: string, password: string) {
  const client = requireClient();
  return client.auth.signInWithPassword({ email, password });
}

export async function signOutOnline() {
  const client = requireClient();
  const result = await client.auth.signOut();
  if (result.error) {
    return client.auth.signOut({ scope: 'local' });
  }
  return result;
}

export async function fetchMyDashboard(): Promise<{
  exists: boolean;
  profile?: PlayerProfile;
}> {
  const client = requireClient();
  const { data, error } = await client.rpc('get_my_dashboard');
  if (error) throw new Error(error.message);
  return data as { exists: boolean; profile?: PlayerProfile };
}

export async function createOnlinePlayerAndPet(params: {
  displayName: string;
  petName: string;
  species: PetSpecies;
  isPublic?: boolean;
  seedXp?: number;
  seedHunger?: number;
  seedHappiness?: number;
}): Promise<{ id: string; player_id: string }> {
  const client = requireClient();
  const { data, error } = await client.rpc('create_player_and_pet', {
    p_display_name: params.displayName,
    p_pet_name: params.petName,
    p_species: params.species,
    p_is_public: params.isPublic ?? true,
    p_seed_xp: params.seedXp ?? 0,
    p_seed_hunger: params.seedHunger ?? 82,
    p_seed_happiness: params.seedHappiness ?? 84,
  });
  if (error) throw new Error(error.message);
  return data as { id: string; player_id: string };
}

export async function performOnlineOwnerAction(
  actionId: OwnerActionId,
): Promise<OnlineActionResponse> {
  const client = requireClient();
  const { data, error } = await client.rpc('perform_owner_action', {
    p_action_id: actionId,
  });
  if (error) throw new Error(error.message);
  return data as OnlineActionResponse;
}

export async function performOnlineVisitorAction(
  targetPlayerId: string,
  actionId: VisitorActionId,
): Promise<OnlineActionResponse> {
  const client = requireClient();
  const { data, error } = await client.rpc('perform_visitor_action', {
    p_target_player_id: targetPlayerId,
    p_action_id: actionId,
  });
  if (error) throw new Error(error.message);
  return data as OnlineActionResponse;
}

export async function lookupOnlinePlayer(playerId: string): Promise<OnlineLookupResponse> {
  const client = requireClient();
  const { data, error } = await client.rpc('lookup_player_by_id', {
    p_player_id: playerId,
  });
  if (error) throw new Error(error.message);
  return data as OnlineLookupResponse;
}

export async function fetchOnlineFriends(): Promise<FriendSummary[]> {
  const client = requireClient();
  const { data, error } = await client.rpc('get_my_friends');
  if (error) throw new Error(error.message);
  return (data ?? []) as FriendSummary[];
}

export async function fetchOnlineVisitProfile(
  playerId: string,
): Promise<OnlineVisitResponse> {
  const client = requireClient();
  const { data, error } = await client.rpc('get_visit_profile', {
    p_player_id: playerId,
  });
  if (error) throw new Error(error.message);
  return data as OnlineVisitResponse;
}

export async function addOnlineFriend(playerId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('add_friend_by_player_id', {
    p_player_id: playerId,
  });
  if (error) throw new Error(error.message);
}

export async function removeOnlineFriend(playerId: string): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('remove_friend_by_player_id', {
    p_player_id: playerId,
  });
  if (error) throw new Error(error.message);
}

export async function updateOnlineSettings(params: {
  displayName: string;
  petName: string;
  isPublic: boolean;
}): Promise<void> {
  const client = requireClient();
  const { error } = await client.rpc('update_my_settings', {
    p_display_name: params.displayName,
    p_pet_name: params.petName,
    p_is_public: params.isPublic,
  });
  if (error) throw new Error(error.message);
}
