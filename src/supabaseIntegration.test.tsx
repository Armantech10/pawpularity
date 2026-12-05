import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAdoptedPet } from './game/rules';
import {
  getLocalMigrationCandidate,
  loadStore,
  markLocalDemoMigrated,
  saveStore,
  STORAGE_KEY,
} from './game/storage';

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
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('validates email/password and supports falling back to Local Demo Mode', async () => {
    const { AuthScreen } = await import('./screens/AuthScreen');
    const onUseLocalDemo = vi.fn();
    render(<AuthScreen localCandidate={null} onUseLocalDemo={onUseLocalDemo} />);

    fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: 'invalid' } });
    fireEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/valid email/i);

    fireEvent.click(screen.getByRole('button', { name: /continue in local demo mode/i }));
    expect(onUseLocalDemo).toHaveBeenCalledTimes(1);
  });

  it('rejects online API calls cleanly when Supabase env vars are missing', async () => {
    const { fetchMyDashboard } = await import('./services/pawpularityApi');
    await expect(fetchMyDashboard()).rejects.toThrow(/supabase is not configured/i);
  });
});

describe('Settings log out flow', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.resetModules();
  });

  afterEach(() => {
    vi.doUnmock('./lib/supabase');
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('asks for confirmation before logging out in SettingsScreen', async () => {
    const { SettingsScreen } = await import('./screens/SettingsScreen');
    const onSignOut = vi.fn().mockResolvedValue(undefined);
    const player = {
      id: 'PAW-7K4Q',
      displayName: 'Alex',
      isPublic: true,
      friendIds: [],
      pet: createAdoptedPet('Alex', 'PAW-7K4Q', 'Mochi', 'cat', 1_000_000),
    };

    render(
      <SettingsScreen
        mode="online"
        isSupabaseConfigured
        userEmail="alex@example.com"
        player={player}
        onSaveSettings={vi.fn()}
        onResetGame={vi.fn()}
        onSignOut={onSignOut}
        theme="night"
        onThemeChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /log out/i }));
    expect(onSignOut).not.toHaveBeenCalled();
    expect(screen.getByRole('region', { name: /confirm log out/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onSignOut).not.toHaveBeenCalled();
    expect(screen.queryByRole('region', { name: /confirm log out/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /log out/i }));
    fireEvent.click(screen.getByRole('button', { name: /yes, log out/i }));
    await vi.waitFor(() => {
      expect(onSignOut).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: /yes, log out/i })).not.toBeDisabled();
    });
  });

  it('signs out, returns to sign-in screen, and preserves saved data', async () => {
    const store = loadStore(1_000_000);
    store.currentPlayerId = 'PAW-LOCAL';
    store.players['PAW-LOCAL'] = {
      id: 'PAW-LOCAL',
      displayName: 'Alex',
      isPublic: true,
      friendIds: [],
      pet: createAdoptedPet('Alex', 'PAW-LOCAL', 'Mochi', 'cat', 1_000_000),
    };
    saveStore(store);

    const mockSignOut = vi.fn().mockResolvedValue({ error: null });
    const mockRpc = vi.fn(async (fnName: string) => {
      if (fnName === 'get_my_dashboard') {
        return {
          data: {
            exists: true,
            profile: {
              id: 'PAW-7K4Q',
              displayName: 'Alex',
              isPublic: true,
              friendIds: [],
              pet: createAdoptedPet('Alex', 'PAW-7K4Q', 'Mochi', 'cat', 1_000_000),
            },
          },
          error: null,
        };
      }
      if (fnName === 'get_my_friends') {
        return { data: [], error: null };
      }
      return { data: null, error: null };
    });

    vi.doMock('./lib/supabase', () => ({
      isSupabaseConfigured: true,
      supabase: {
        auth: {
          getSession: vi.fn().mockResolvedValue({
            data: { session: { user: { id: 'user-1', email: 'alex@example.com' } } },
          }),
          onAuthStateChange: vi.fn(() => ({
            data: { subscription: { unsubscribe: vi.fn() } },
          })),
          signOut: mockSignOut,
        },
        rpc: mockRpc,
      },
    }));

    const { App } = await import('./App');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Mochi' })).toBeInTheDocument();

    const desktopNav = screen.getByRole('navigation', { name: /main navigation/i });
    fireEvent.click(within(desktopNav).getByRole('button', { name: /settings/i }));

    fireEvent.click(screen.getByRole('button', { name: /log out/i }));
    expect(mockSignOut).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /yes, log out/i }));

    expect(await screen.findByRole('heading', { name: /welcome back!/i })).toBeInTheDocument();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('Mochi');
  });
});
