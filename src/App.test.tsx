import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from './game/storage';

describe('Pawpularity App flows', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.resetModules();
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('completes onboarding, performs care actions, visits friends, and saves settings', async () => {
    const { App } = await import('./App');
    render(<App />);

    // Onboarding screen
    expect(screen.getByRole('heading', { name: /a cozy little world for your new best friend/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/your display name/i), { target: { value: 'Alex' } });
    fireEvent.click(screen.getByRole('button', { name: /pip fox/i }));
    fireEvent.change(screen.getByLabelText(/name your pip fox/i), { target: { value: 'MapleJr' } });
    fireEvent.click(screen.getByRole('button', { name: /adopt maplejr/i }));

    // My Pet screen with unique PAW- ID
    expect(screen.getByRole('heading', { name: 'MapleJr' })).toBeInTheDocument();
    const idBanner = screen.getByLabelText(/share id: paw-/i);
    expect(idBanner.textContent).toMatch(/PAW-[A-Z0-9]{4}/);

    // Care action updates XP and sets cooldown
    const feedButton = screen.getByRole('button', { name: /feed/i });
    fireEvent.click(feedButton);
    expect(screen.getByText(/feed complete! \+12 xp/i)).toBeInTheDocument();
    expect(feedButton).toBeDisabled();

    // Navigate to Friends & search neighbor by ID
    const desktopNav = screen.getByRole('navigation', { name: /main navigation/i });
    fireEvent.click(within(desktopNav).getByRole('button', { name: /friends/i }));

    const searchInput = screen.getByRole('textbox', { name: /player id/i });
    fireEvent.change(searchInput, { target: { value: 'PAW-9999' } });
    fireEvent.click(screen.getByRole('button', { name: /search id/i }));
    expect(screen.getByText(/no player found with id/i)).toBeInTheDocument();

    // Look up private profile PAW-9X4P without exposing owner or pet name
    fireEvent.change(searchInput, { target: { value: 'PAW-9X4P' } });
    fireEvent.click(screen.getByRole('button', { name: /search id/i }));
    expect(screen.getByText(/has a private profile — visits are turned off/i)).toBeInTheDocument();
    expect(screen.queryByText(/kai/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/pebble/i)).not.toBeInTheDocument();

    // Look up public neighbor PAW-6C4H, add friend, and visit
    fireEvent.change(searchInput, { target: { value: 'PAW-6C4H' } });
    fireEvent.click(screen.getByRole('button', { name: /search id/i }));
    fireEvent.click(screen.getByRole('button', { name: /\+ add friend/i }));
    fireEvent.click(screen.getAllByRole('button', { name: /visit pet/i })[0]);

    // Visit Pet screen & supportive visitor interaction
    expect(screen.getByRole('heading', { name: 'Clover' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /give headpat/i }));
    expect(screen.getByText(/you sent give headpat to clover/i)).toBeInTheDocument();
    expect(screen.getByText(/alex \(paw-/i)).toBeInTheDocument();

    // Settings screen updates display name, pet name, and privacy (without redundant ID badge)
    fireEvent.click(within(desktopNav).getByRole('button', { name: /settings/i }));
    expect(screen.queryByLabelText(/your id: paw-/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^share id: paw-/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/display name/i), { target: { value: 'Jordan' } });
    fireEvent.change(screen.getByLabelText(/pet name/i), { target: { value: 'Waffles' } });
    fireEvent.click(screen.getByRole('switch', { name: /public pet profile/i }));
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    expect(await screen.findByText(/settings saved!/i)).toBeInTheDocument();

    // Persisted in localStorage and prior visitor activity is anonymized after switching to private
    const saved = window.localStorage.getItem(STORAGE_KEY);
    expect(saved).toContain('Jordan');
    expect(saved).toContain('Waffles');
    const parsed = JSON.parse(saved!) as {
      currentPlayerId: string;
      players: Record<string, { pet: { activityHistory: Array<{ summary: string; actorId: string }> } }>;
    };
    const cloverLatest = parsed.players['PAW-6C4H'].pet.activityHistory[0];
    expect(cloverLatest.actorId).toBe('PRIVATE');
    expect(cloverLatest.summary).toBe('A private visitor gave Clover a friendly headpat');
    expect(cloverLatest.summary).not.toContain(parsed.currentPlayerId);
  });
});
