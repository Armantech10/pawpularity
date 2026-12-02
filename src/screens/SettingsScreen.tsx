import { useState, type FormEvent } from 'react';
import type { PlayerProfile } from '../game/types';

interface SettingsScreenProps {
  mode: 'local' | 'online';
  isSupabaseConfigured: boolean;
  userEmail?: string | null;
  player: PlayerProfile;
  onSaveSettings: (updates: {
    displayName: string;
    petName: string;
    isPublic: boolean;
  }) => void | Promise<void>;
  onResetGame: () => void;
  onSignOut?: () => void | Promise<void>;
  onSwitchToOnline?: () => void;
}

export function SettingsScreen({
  mode,
  isSupabaseConfigured,
  userEmail,
  player,
  onSaveSettings,
  onResetGame,
  onSignOut,
  onSwitchToOnline,
}: SettingsScreenProps) {
  const [displayName, setDisplayName] = useState(player.displayName);
  const [petName, setPetName] = useState(player.pet.name);
  const [isPublic, setIsPublic] = useState(player.isPublic);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanDisplay = displayName.trim();
    const cleanPet = petName.trim();

    if (cleanDisplay.length < 2) {
      setStatus({ type: 'error', text: 'Display name must be at least 2 characters.' });
      return;
    }
    if (cleanPet.length < 1) {
      setStatus({ type: 'error', text: 'Pet name cannot be empty.' });
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({ displayName: cleanDisplay, petName: cleanPet, isPublic });
      setStatus({ type: 'success', text: 'Settings saved!' });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ maxWidth: '640px', margin: '0 auto' }} className="stack-col">
      <section className="card" aria-labelledby="settings-heading">
        <h1
          id="settings-heading"
          className="section-heading"
          style={{ fontSize: '1.35rem', marginBottom: '18px' }}
        >
          ⚙️ Profile & Pet Settings
        </h1>

        <form onSubmit={handleSubmit} className="stack-col" noValidate>
          <div className="field-group">
            <label htmlFor="settings-display-name" className="field-label">
              Display name
            </label>
            <input
              id="settings-display-name"
              type="text"
              className="text-input"
              maxLength={24}
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                setStatus(null);
              }}
              disabled={saving}
            />
          </div>

          <div className="field-group">
            <label htmlFor="settings-pet-name" className="field-label">
              Pet name
            </label>
            <input
              id="settings-pet-name"
              type="text"
              className="text-input"
              maxLength={24}
              value={petName}
              onChange={(e) => {
                setPetName(e.target.value);
                setStatus(null);
              }}
              disabled={saving}
            />
          </div>

          <div className="toggle-row">
            <div>
              <div style={{ fontWeight: 700 }} id="public-profile-label">
                Public pet profile
              </div>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                {isPublic
                  ? 'Players with your Player ID can visit your pet and send headpats or treats.'
                  : 'Your pet garden is private; visitors cannot view or interact with your pet.'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isPublic}
              aria-labelledby="public-profile-label"
              className="switch-btn"
              disabled={saving}
              onClick={() => {
                setIsPublic((prev) => !prev);
                setStatus(null);
              }}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          {status && (
            <div className={`feedback-banner ${status.type}`} role="status" aria-live="polite">
              <span>{status.text}</span>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </section>

      {mode === 'online' ? (
        <section className="card" aria-labelledby="account-heading">
          <h2 id="account-heading" className="section-heading">
            ☁️ Online Account
          </h2>
          <p style={{ margin: '8px 0 14px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Signed in as <strong>{userEmail ?? 'authenticated player'}</strong>. Your pet, friends,
            cooldowns, and activity history are saved to Supabase. Your email is private and never
            shared with other players.
          </p>
          {onSignOut && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void onSignOut()}>
              Sign Out
            </button>
          )}
        </section>
      ) : (
        <section className="card" aria-labelledby="local-data-heading">
          <h2 id="local-data-heading" className="section-heading">
            💾 Local Demo Mode
          </h2>
          <p style={{ margin: '8px 0 14px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            {isSupabaseConfigured
              ? 'You are currently playing in Local Demo Mode in this browser. Sign in or create an account to save online and play with friends across devices.'
              : 'Pawpularity is running in Local Demo Mode because VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are not configured yet. Progress is saved locally in this browser.'}
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
            {isSupabaseConfigured && onSwitchToOnline && (
              <button type="button" className="btn btn-primary btn-sm" onClick={onSwitchToOnline}>
                Sign In / Create Online Account
              </button>
            )}

            {!confirmReset ? (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setConfirmReset(true)}
              >
                Reset Local Game Data
              </button>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--danger)' }}>
                  Start fresh and return to adoption?
                </span>
                <button type="button" className="btn btn-danger btn-sm" onClick={onResetGame}>
                  Yes, Reset Data
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
