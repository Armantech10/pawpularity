export type PetSpecies = 'cat' | 'dog' | 'fox' | 'bunny';

export type PetMood = 'idle' | 'happy' | 'hungry' | 'playing';

export type OwnerActionId = 'feed' | 'pet' | 'play' | 'groom';
export type VisitorActionId = 'visit_pat' | 'visit_treat';
export type CareActionId = OwnerActionId | VisitorActionId;

export interface ActivityEntry {
  id: string;
  timestamp: number;
  actorId: string;
  actorName: string;
  isVisitor: boolean;
  action: CareActionId | 'adopt' | 'milestone';
  summary: string;
  xpDelta: number;
}

export interface PetState {
  name: string;
  species: PetSpecies;
  hunger: number; // 10..100
  happiness: number; // 20..100
  xp: number;
  adoptedAt: number;
  lastUpdatedAt: number;
  ownerCooldowns: Partial<Record<OwnerActionId, number>>; // timestamp when cooldown expires
  visitorCooldowns: Record<string, Partial<Record<VisitorActionId, number>>>; // keyed by visitor playerId
  recentReaction?: {
    mood: PetMood;
    message: string;
    expiresAt: number;
  };
  activityHistory: ActivityEntry[];
}

export interface PlayerProfile {
  id: string; // e.g. PAW-7K4Q
  displayName: string;
  isPublic: boolean;
  pet: PetState;
  friendIds: string[];
  isDemo?: boolean;
}

export interface MilestoneDefinition {
  id: string;
  levelRequired: number;
  title: string;
  description: string;
  badge: string;
}

export interface ActionDefinition<TId extends CareActionId = CareActionId> {
  id: TId;
  label: string;
  description: string;
  icon: string;
  hungerDelta: number;
  happinessDelta: number;
  xpGain: number;
  cooldownMs: number;
  reactionMood: PetMood;
  reactionMessages: string[];
}

export interface PawpularityStore {
  version: number;
  currentPlayerId: string | null;
  players: Record<string, PlayerProfile>;
}
