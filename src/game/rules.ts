import type {
  ActionDefinition,
  ActivityEntry,
  MilestoneDefinition,
  OwnerActionId,
  PetMood,
  PetSpecies,
  PetState,
  PlayerProfile,
  VisitorActionId,
} from './types';

export const MIN_HUNGER = 10;
export const MAX_STAT = 100;
export const MIN_HAPPINESS = 25;
export const HUNGER_DECAY_INTERVAL_MS = 5 * 60 * 1000; // -1 hunger every 5 minutes
export const HAPPINESS_DECAY_INTERVAL_MS = 12 * 60 * 1000; // -1 happiness every 12 minutes
export const REACTION_DURATION_MS = 4500;
export const MAX_ACTIVITY_HISTORY = 40;

export interface SpeciesInfo {
  id: PetSpecies;
  label: string;
  tagline: string;
  accentColor: string;
  softBg: string;
  defaultNames: string[];
}

export const SPECIES_CATALOG: Record<PetSpecies, SpeciesInfo> = {
  cat: {
    id: 'cat',
    label: 'Mochi Cat',
    tagline: 'Cozy sunbeam napper & biscuit maker',
    accentColor: '#E86A4A',
    softBg: '#FFE8DF',
    defaultNames: ['Mochi', 'Clementine', 'Waffles', 'Boba'],
  },
  dog: {
    id: 'dog',
    label: 'Biscuit Pup',
    tagline: 'Bouncy tail-wagger & loyal bestie',
    accentColor: '#D9822B',
    softBg: '#FFF0D6',
    defaultNames: ['Biscuit', 'Peanut', 'Sunny', 'Barnaby'],
  },
  fox: {
    id: 'fox',
    label: 'Pip Fox',
    tagline: 'Clever woodland wanderer with big ears',
    accentColor: '#D45B38',
    softBg: '#FFE3D8',
    defaultNames: ['Pip', 'Maple', 'Rusty', 'Hazel'],
  },
  bunny: {
    id: 'bunny',
    label: 'Clover Bunny',
    tagline: 'Soft nose-twitcher & garden hopper',
    accentColor: '#8B65A8',
    softBg: '#F3E8FA',
    defaultNames: ['Clover', 'Pebble', 'Daisy', 'Thistle'],
  },
};

export const MILESTONES: MilestoneDefinition[] = [
  {
    id: 'cozy-arrival',
    levelRequired: 1,
    title: 'Cozy Arrival',
    description: 'Welcomed your companion into their new home.',
    badge: '🏡',
  },
  {
    id: 'best-buds',
    levelRequired: 2,
    title: 'Best Buds',
    description: 'Built a warm daily bond through steady care.',
    badge: '💛',
  },
  {
    id: 'snack-connoisseur',
    levelRequired: 3,
    title: 'Snack Connoisseur',
    description: 'Knows every treat jar in the kitchen.',
    badge: '🍪',
  },
  {
    id: 'neighborhood-sweetheart',
    levelRequired: 5,
    title: 'Neighborhood Sweetheart',
    description: 'Friends love stopping by your pet garden.',
    badge: '🌸',
  },
  {
    id: 'sunshine-companion',
    levelRequired: 7,
    title: 'Sunshine Companion',
    description: 'Radiates cozy joy on every visit.',
    badge: '☀️',
  },
  {
    id: 'pawpular-legend',
    levelRequired: 10,
    title: 'Pawpular Legend',
    description: 'The most celebrated companion on the block!',
    badge: '👑',
  },
];

export const OWNER_ACTIONS: Record<OwnerActionId, ActionDefinition<OwnerActionId>> = {
  feed: {
    id: 'feed',
    label: 'Feed',
    description: 'Serve a warm cozy meal',
    icon: '🥣',
    hungerDelta: 28,
    happinessDelta: 6,
    xpGain: 12,
    cooldownMs: 20_000,
    reactionMood: 'happy',
    reactionMessages: [
      'Crunching happily on tasty kibble!',
      'Yum! Tummy is warm and cozy.',
      'Left not a single crumb behind!',
    ],
  },
  pet: {
    id: 'pet',
    label: 'Pet',
    description: 'Gentle chin & ear scratches',
    icon: '🫶',
    hungerDelta: 0,
    happinessDelta: 16,
    xpGain: 10,
    cooldownMs: 10_000,
    reactionMood: 'happy',
    reactionMessages: [
      'Leaning right into your hand!',
      'Soaking up all the cozy scritches.',
      'Making the happiest little sigh!',
    ],
  },
  play: {
    id: 'play',
    label: 'Play',
    description: 'Toss a plush toy & zoom around',
    icon: '🧶',
    hungerDelta: -6,
    happinessDelta: 22,
    xpGain: 16,
    cooldownMs: 25_000,
    reactionMood: 'playing',
    reactionMessages: [
      'Full zoomies across the rug!',
      'Pounced on the favorite plush toy!',
      'Bouncing with playful energy!',
    ],
  },
  groom: {
    id: 'groom',
    label: 'Groom',
    description: 'Brush coat until silky & neat',
    icon: '🪮',
    hungerDelta: 0,
    happinessDelta: 14,
    xpGain: 14,
    cooldownMs: 30_000,
    reactionMood: 'happy',
    reactionMessages: [
      'Fluffy, brushed, and sparkling clean!',
      'Showing off that fresh cozy fluff!',
      'Practically glowing after brush time.',
    ],
  },
};

export const VISITOR_ACTIONS: Record<VisitorActionId, ActionDefinition<VisitorActionId>> = {
  visit_pat: {
    id: 'visit_pat',
    label: 'Give Headpat',
    description: 'Send a friendly hello & pat',
    icon: '👋',
    hungerDelta: 0,
    happinessDelta: 8,
    xpGain: 6,
    cooldownMs: 60_000,
    reactionMood: 'happy',
    reactionMessages: [
      'Wiggled happily at your friendly visit!',
      'Loved your gentle headpat!',
    ],
  },
  visit_treat: {
    id: 'visit_treat',
    label: 'Leave Treat',
    description: 'Share a bite-sized pocket biscuit',
    icon: '🦴',
    hungerDelta: 12,
    happinessDelta: 6,
    xpGain: 6,
    cooldownMs: 90_000,
    reactionMood: 'happy',
    reactionMessages: [
      'Munched your thoughtful treat right away!',
      'Thankful for the surprise snack!',
    ],
  },
};

export function clampStat(value: number, min = 0, max = MAX_STAT): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Total XP required to reach a given level (Level 1 = 0 XP).
 * Level 1->2: 40, 2->3: 60, 3->4: 80, etc.
 */
export function xpRequiredForLevel(level: number): number {
  if (level <= 1) return 0;
  let total = 0;
  for (let l = 1; l < level; l += 1) {
    total += 40 + (l - 1) * 20;
  }
  return total;
}

export interface LevelInfo {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  xpForNextLevel: number;
  xpRemaining: number;
  progressPercent: number;
}

export function getLevelInfo(totalXp: number): LevelInfo {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (safeXp >= xpRequiredForLevel(level + 1)) {
    level += 1;
  }

  const levelStart = xpRequiredForLevel(level);
  const nextLevelStart = xpRequiredForLevel(level + 1);
  const span = nextLevelStart - levelStart;
  const currentLevelXp = safeXp - levelStart;

  return {
    level,
    totalXp: safeXp,
    currentLevelXp,
    xpForNextLevel: span,
    xpRemaining: Math.max(0, nextLevelStart - safeXp),
    progressPercent: Math.min(100, Math.round((currentLevelXp / span) * 100)),
  };
}

export interface MilestoneProgress {
  unlocked: MilestoneDefinition[];
  nextMilestone: MilestoneDefinition | null;
  progressPercent: number;
}

export function getMilestoneProgress(totalXp: number): MilestoneProgress {
  const { level } = getLevelInfo(totalXp);
  const unlocked = MILESTONES.filter((m) => level >= m.levelRequired);
  const nextMilestone = MILESTONES.find((m) => level < m.levelRequired) ?? null;

  if (!nextMilestone) {
    return { unlocked, nextMilestone: null, progressPercent: 100 };
  }

  const targetXp = xpRequiredForLevel(nextMilestone.levelRequired);
  const prevMilestone = unlocked[unlocked.length - 1];
  const baseXp = prevMilestone ? xpRequiredForLevel(prevMilestone.levelRequired) : 0;
  const span = Math.max(1, targetXp - baseXp);
  const progressPercent = Math.min(
    100,
    Math.max(0, Math.round(((totalXp - baseXp) / span) * 100)),
  );

  return { unlocked, nextMilestone, progressPercent };
}

/**
 * Applies friendly passive hunger & happiness drift based on elapsed time.
 * Pets NEVER die, NEVER lose XP/levels/milestones, and stats stay above gentle floors.
 */
export function applyTimeDecay(pet: PetState, now: number = Date.now()): PetState {
  const elapsed = Math.max(0, now - pet.lastUpdatedAt);
  if (elapsed < HUNGER_DECAY_INTERVAL_MS && (!pet.recentReaction || pet.recentReaction.expiresAt > now)) {
    return pet;
  }

  const hungerSteps = Math.floor(elapsed / HUNGER_DECAY_INTERVAL_MS);
  const happinessSteps = Math.floor(elapsed / HAPPINESS_DECAY_INTERVAL_MS);

  const nextHunger =
    hungerSteps > 0 ? clampStat(pet.hunger - hungerSteps, MIN_HUNGER, MAX_STAT) : pet.hunger;
  const nextHappiness =
    happinessSteps > 0
      ? clampStat(pet.happiness - happinessSteps, MIN_HAPPINESS, MAX_STAT)
      : pet.happiness;

  const recentReaction =
    pet.recentReaction && pet.recentReaction.expiresAt > now ? pet.recentReaction : undefined;

  if (
    nextHunger === pet.hunger &&
    nextHappiness === pet.happiness &&
    recentReaction === pet.recentReaction &&
    hungerSteps === 0 &&
    happinessSteps === 0
  ) {
    return pet;
  }

  const remainderMs = elapsed % HUNGER_DECAY_INTERVAL_MS;
  const updatedTimestamp = hungerSteps > 0 ? now - remainderMs : pet.lastUpdatedAt;

  return {
    ...pet,
    hunger: nextHunger,
    happiness: nextHappiness,
    lastUpdatedAt: updatedTimestamp,
    recentReaction,
  };
}

export function derivePetMood(pet: PetState, now: number = Date.now()): PetMood {
  if (pet.recentReaction && pet.recentReaction.expiresAt > now) {
    return pet.recentReaction.mood;
  }
  if (pet.hunger <= 35) {
    return 'hungry';
  }
  if (pet.happiness >= 75 && pet.hunger >= 50) {
    return 'happy';
  }
  return 'idle';
}

export interface MoodDisplay {
  mood: PetMood;
  label: string;
  hint: string;
  badgeTone: 'happy' | 'hungry' | 'playing' | 'idle';
}

export function getMoodDisplay(pet: PetState, now: number = Date.now()): MoodDisplay {
  const mood = derivePetMood(pet, now);
  if (pet.recentReaction && pet.recentReaction.expiresAt > now) {
    return {
      mood,
      label: mood === 'playing' ? 'Playful' : 'Delighted',
      hint: pet.recentReaction.message,
      badgeTone: mood,
    };
  }

  switch (mood) {
    case 'hungry':
      return {
        mood,
        label: 'Peckish',
        hint: `${pet.name}'s tummy is rumbling for a snack!`,
        badgeTone: 'hungry',
      };
    case 'happy':
      return {
        mood,
        label: 'Glowing',
        hint: `${pet.name} is feeling super loved and cozy.`,
        badgeTone: 'happy',
      };
    case 'playing':
      return {
        mood,
        label: 'Playful',
        hint: `${pet.name} is ready for fun and zoomies!`,
        badgeTone: 'playing',
      };
    case 'idle':
    default:
      return {
        mood: 'idle',
        label: 'Cozy',
        hint: `${pet.name} is lounging peacefully nearby.`,
        badgeTone: 'idle',
      };
  }
}

export function getOwnerActionCooldownMs(
  pet: PetState,
  actionId: OwnerActionId,
  now: number = Date.now(),
): number {
  const expiresAt = pet.ownerCooldowns[actionId] ?? 0;
  return Math.max(0, expiresAt - now);
}

export function getVisitorActionCooldownMs(
  pet: PetState,
  visitorId: string,
  actionId: VisitorActionId,
  now: number = Date.now(),
): number {
  const visitorMap = pet.visitorCooldowns[visitorId];
  const expiresAt = visitorMap?.[actionId] ?? 0;
  return Math.max(0, expiresAt - now);
}

export interface ActionOutcome {
  ok: boolean;
  reason?: string;
  cooldownRemainingMs?: number;
  updatedPet: PetState;
  leveledUpTo?: number;
  unlockedMilestones: MilestoneDefinition[];
  reactionMessage?: string;
}

function makeActivityId(now: number, action: string): string {
  return `${now}-${action}-${Math.random().toString(36).slice(2, 7)}`;
}

function applyActionAndLog(
  pet: PetState,
  actor: { id: string; displayName: string },
  isVisitor: boolean,
  def: ActionDefinition,
  summaryText: string,
  now: number,
): {
  updatedPet: PetState;
  leveledUpTo?: number;
  unlockedMilestones: MilestoneDefinition[];
  reactionMessage: string;
} {
  const decayed = applyTimeDecay(pet, now);
  const prevLevel = getLevelInfo(decayed.xp).level;
  const nextXp = decayed.xp + def.xpGain;
  const nextLevel = getLevelInfo(nextXp).level;

  const unlockedMilestones = MILESTONES.filter(
    (m) => m.levelRequired > prevLevel && m.levelRequired <= nextLevel,
  );

  const reactionMessage =
    def.reactionMessages[Math.floor(Math.random() * def.reactionMessages.length)];

  const newEntries: ActivityEntry[] = [
    {
      id: makeActivityId(now, def.id),
      timestamp: now,
      actorId: actor.id,
      actorName: actor.displayName,
      isVisitor,
      action: def.id,
      summary: summaryText,
      xpDelta: def.xpGain,
    },
  ];

  for (const milestone of unlockedMilestones) {
    newEntries.unshift({
      id: makeActivityId(now, `milestone-${milestone.id}`),
      timestamp: now,
      actorId: actor.id,
      actorName: actor.displayName,
      isVisitor: false,
      action: 'milestone',
      summary: `Reached Level ${nextLevel} and unlocked "${milestone.title}" ${milestone.badge}`,
      xpDelta: 0,
    });
  }

  const nextHistory = [...newEntries, ...decayed.activityHistory].slice(0, MAX_ACTIVITY_HISTORY);

  const updatedPet: PetState = {
    ...decayed,
    hunger: clampStat(decayed.hunger + def.hungerDelta, MIN_HUNGER, MAX_STAT),
    happiness: clampStat(decayed.happiness + def.happinessDelta, MIN_HAPPINESS, MAX_STAT),
    xp: nextXp,
    lastUpdatedAt: now,
    recentReaction: {
      mood: def.reactionMood,
      message: reactionMessage,
      expiresAt: now + REACTION_DURATION_MS,
    },
    activityHistory: nextHistory,
  };

  return {
    updatedPet,
    leveledUpTo: nextLevel > prevLevel ? nextLevel : undefined,
    unlockedMilestones,
    reactionMessage,
  };
}

export function executeOwnerAction(
  player: PlayerProfile,
  actionId: OwnerActionId,
  now: number = Date.now(),
): ActionOutcome {
  const def = OWNER_ACTIONS[actionId];
  const remaining = getOwnerActionCooldownMs(player.pet, actionId, now);
  if (remaining > 0) {
    return {
      ok: false,
      reason: `${def.label} is resting for ${Math.ceil(remaining / 1000)}s.`,
      cooldownRemainingMs: remaining,
      updatedPet: player.pet,
      unlockedMilestones: [],
    };
  }

  const summaryMap: Record<OwnerActionId, string> = {
    feed: `${player.displayName} served ${player.pet.name} a warm meal`,
    pet: `${player.displayName} gave ${player.pet.name} cozy scritches`,
    play: `${player.displayName} played a lively game with ${player.pet.name}`,
    groom: `${player.displayName} brushed ${player.pet.name}'s coat`,
  };

  const result = applyActionAndLog(
    player.pet,
    { id: player.id, displayName: player.displayName },
    false,
    def,
    summaryMap[actionId],
    now,
  );

  result.updatedPet = {
    ...result.updatedPet,
    ownerCooldowns: {
      ...result.updatedPet.ownerCooldowns,
      [actionId]: now + def.cooldownMs,
    },
  };

  return {
    ok: true,
    ...result,
  };
}

export function executeVisitorAction(
  targetOwner: PlayerProfile,
  visitor: PlayerProfile,
  actionId: VisitorActionId,
  now: number = Date.now(),
): ActionOutcome {
  if (targetOwner.id === visitor.id) {
    return {
      ok: false,
      reason: 'Use owner care actions on your own pet!',
      updatedPet: targetOwner.pet,
      unlockedMilestones: [],
    };
  }

  if (!targetOwner.isPublic) {
    return {
      ok: false,
      reason: 'This pet profile is private.',
      updatedPet: targetOwner.pet,
      unlockedMilestones: [],
    };
  }

  const def = VISITOR_ACTIONS[actionId];
  const remaining = getVisitorActionCooldownMs(targetOwner.pet, visitor.id, actionId, now);
  if (remaining > 0) {
    return {
      ok: false,
      reason: `${def.label} will be ready again in ${Math.ceil(remaining / 1000)}s.`,
      cooldownRemainingMs: remaining,
      updatedPet: targetOwner.pet,
      unlockedMilestones: [],
    };
  }

  const summaryMap: Record<VisitorActionId, string> = visitor.isPublic
    ? {
        visit_pat: `${visitor.displayName} (${visitor.id}) gave ${targetOwner.pet.name} a friendly headpat`,
        visit_treat: `${visitor.displayName} (${visitor.id}) left ${targetOwner.pet.name} a pocket treat`,
      }
    : {
        visit_pat: `A private visitor gave ${targetOwner.pet.name} a friendly headpat`,
        visit_treat: `A private visitor left ${targetOwner.pet.name} a pocket treat`,
      };

  const actor = visitor.isPublic
    ? { id: visitor.id, displayName: visitor.displayName }
    : { id: 'PRIVATE', displayName: 'Private visitor' };

  const result = applyActionAndLog(
    targetOwner.pet,
    actor,
    true,
    def,
    summaryMap[actionId],
    now,
  );

  result.updatedPet = {
    ...result.updatedPet,
    visitorCooldowns: {
      ...result.updatedPet.visitorCooldowns,
      [visitor.id]: {
        ...(result.updatedPet.visitorCooldowns[visitor.id] ?? {}),
        [actionId]: now + def.cooldownMs,
      },
    },
  };

  return {
    ok: true,
    ...result,
  };
}

export function createAdoptedPet(
  ownerName: string,
  ownerId: string,
  petName: string,
  species: PetSpecies,
  now: number = Date.now(),
): PetState {
  const cleanPetName = petName.trim();
  return {
    name: cleanPetName,
    species,
    hunger: 82,
    happiness: 84,
    xp: 0,
    adoptedAt: now,
    lastUpdatedAt: now,
    ownerCooldowns: {},
    visitorCooldowns: {},
    recentReaction: {
      mood: 'happy',
      message: `${cleanPetName} is thrilled to meet you, ${ownerName}!`,
      expiresAt: now + REACTION_DURATION_MS,
    },
    activityHistory: [
      {
        id: makeActivityId(now, 'adopt'),
        timestamp: now,
        actorId: ownerId,
        actorName: ownerName,
        isVisitor: false,
        action: 'adopt',
        summary: `${ownerName} adopted ${cleanPetName} the ${SPECIES_CATALOG[species].label}!`,
        xpDelta: 0,
      },
    ],
  };
}

export function formatCooldown(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
}
