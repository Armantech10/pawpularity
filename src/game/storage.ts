import { createDemoPlayers } from './demoData';
import { applyTimeDecay } from './rules';
import type { PawpularityStore, PlayerProfile } from './types';

export const STORAGE_KEY = 'pawpularity.store.v1';
export const MIGRATED_KEY = 'pawpularity.migrated.v1';
export const STORE_VERSION = 1;

export function createInitialStore(now: number = Date.now()): PawpularityStore {
  return {
    version: STORE_VERSION,
    currentPlayerId: null,
    players: createDemoPlayers(now),
  };
}

export function loadStore(now: number = Date.now()): PawpularityStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialStore(now);
    }
    const parsed = JSON.parse(raw) as Partial<PawpularityStore>;
    if (
      !parsed ||
      parsed.version !== STORE_VERSION ||
      typeof parsed.players !== 'object' ||
      parsed.players === null
    ) {
      return createInitialStore(now);
    }

    const demoDefaults = createDemoPlayers(now);
    const mergedPlayers: Record<string, PlayerProfile> = { ...demoDefaults };

    for (const [id, profile] of Object.entries(parsed.players)) {
      if (profile && typeof profile === 'object' && profile.pet && profile.id) {
        mergedPlayers[id] = {
          ...profile,
          pet: applyTimeDecay(profile.pet, now),
        };
      }
    }

    const currentPlayerId =
      parsed.currentPlayerId && mergedPlayers[parsed.currentPlayerId]
        ? parsed.currentPlayerId
        : null;

    return {
      version: STORE_VERSION,
      currentPlayerId,
      players: mergedPlayers,
    };
  } catch {
    return createInitialStore(now);
  }
}

export function saveStore(store: PawpularityStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota / private browsing storage failures gracefully
  }
}

export function resetStore(now: number = Date.now()): PawpularityStore {
  const fresh = createInitialStore(now);
  saveStore(fresh);
  return fresh;
}

export function getLocalMigrationCandidate(now: number = Date.now()): PlayerProfile | null {
  try {
    if (window.localStorage.getItem(MIGRATED_KEY) === 'true') {
      return null;
    }
    const store = loadStore(now);
    if (!store.currentPlayerId) return null;
    const localPlayer = store.players[store.currentPlayerId];
    if (!localPlayer || localPlayer.isDemo) return null;
    return localPlayer;
  } catch {
    return null;
  }
}

export function markLocalDemoMigrated(): void {
  try {
    window.localStorage.setItem(MIGRATED_KEY, 'true');
  } catch {
    // Ignore storage errors gracefully
  }
}
