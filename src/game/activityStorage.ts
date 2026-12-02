export interface ActivityExtras {
  coins: number;
  energy: number;
  health: number;
  unlocked: string[];
  equipped: string | null;
  gamesPlayed: number;
  localJournal: Array<{ id: string; text: string; at: number }>;
}

const KEY = 'pawpularity.activities.v1';

const DEFAULTS: ActivityExtras = {
  coins: 40,
  energy: 76,
  health: 92,
  unlocked: [],
  equipped: null,
  gamesPlayed: 0,
  localJournal: [],
};

function readAll(): Record<string, ActivityExtras> {
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Record<string, ActivityExtras>;
  } catch {
    return {};
  }
}

export function loadActivityExtras(playerId: string): ActivityExtras {
  const stored = readAll()[playerId];
  return stored
    ? {
        ...DEFAULTS,
        ...stored,
        unlocked: Array.isArray(stored.unlocked) ? stored.unlocked : [],
        localJournal: Array.isArray(stored.localJournal) ? stored.localJournal : [],
      }
    : { ...DEFAULTS };
}

export function saveActivityExtras(playerId: string, extras: ActivityExtras): void {
  try {
    const all = readAll();
    all[playerId] = extras;
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // Device storage may be unavailable in private browsing.
  }
}
