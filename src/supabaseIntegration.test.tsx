import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAdoptedPet } from './game/rules';
import {
  getLocalMigrationCandidate,
  loadStore,
  markLocalDemoMigrated,
  saveStore,
} from './game/storage';
import { AuthScreen } from './screens/AuthScreen';
import { fetchMyDashboard } from './services/pawpularityApi';

describe('local migration helpers', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('returns the local player for migration until marked migrated', () => {
    const store = loadStore(1_000_000);
    expect(getLocalMigrationCandidate(1_000_000)).toBeNull();

    store.currentPlayerId = 'PAW-TEST';
    store.players['PAW-TEST'] = {
      id: 'PAW-TEST',
      displayName: 'Alex',
      isPublic: true,
      friendIds: [],
      pet: createAdoptedPet('Alex', 'PAW-TEST', 'Mochi', 'cat', 1_000_000),
    };
    saveStore(store);

    const candidate = getLocalMigrationCandidate(1_000_000);
    expect(candidate?.id).toBe('PAW-TEST');
    expect(candidate?.pet.name).toBe('Mochi');

    markLocalDemoMigrated();
    expect(getLocalMigrationCandidate(1_000_000)).toBeNull();
  });
});

describe('AuthScreen and unconfigured Supabase fallback', () => {
  it('validates email/password and supports falling back to Local Demo Mode', () => {
    const onUseLocalDemo = vi.fn();
    render(<AuthScreen localCandidate={null} onUseLocalDemo={onUseLocalDemo} />);

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'invalid' } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);

    fireEvent.click(screen.getByRole('button', { name: /continue in local demo mode/i }));
    expect(onUseLocalDemo).toHaveBeenCalledTimes(1);
  });

  it('rejects online API calls cleanly when Supabase env vars are missing', async () => {
    await expect(fetchMyDashboard()).rejects.toThrow(/supabase is not configured/i);
  });
});
