import { useState, type FormEvent } from 'react';
import { PetAvatar } from '../components/PetAvatar';
import { getLevelInfo, SPECIES_CATALOG } from '../game/rules';
import type { PetSpecies, PlayerProfile } from '../game/types';

interface OnboardingScreenProps {
  onComplete: (
    displayName: string,
    petName: string,
    species: PetSpecies,
    importLocalPet: boolean,
  ) => void | Promise<void>;
  isOnline?: boolean;
  migrationCandidate?: PlayerProfile | null;
  isSubmitting?: boolean;
  submitError?: string | null;
  onSignOut?: () => void;
}

const SPECIES_LIST = Object.values(SPECIES_CATALOG);

export function OnboardingScreen({
  onComplete,
  isOnline = false,
  migrationCandidate = null,
  isSubmitting = false,
  submitError = null,
  onSignOut,
}: OnboardingScreenProps) {
  const [importLocal, setImportLocal] = useState(Boolean(migrationCandidate));
  const [displayName, setDisplayName] = useState(migrationCandidate?.displayName ?? '');
  const [species, setSpecies] = useState<PetSpecies>(migrationCandidate?.pet.species ?? 'cat');
  const [petName, setPetName] = useState(migrationCandidate?.pet.name ?? 'Mochi');
  const [error, setError] = useState<string | null>(null);

  function handleSelectSpecies(next: PetSpecies) {
    const prevDefaults = SPECIES_CATALOG[species].defaultNames;
    setSpecies(next);
    if (!petName.trim() || prevDefaults.includes(petName.trim())) {
      setPetName(SPECIES_CATALOG[next].defaultNames[0]);
    }
  }

  function handleSuggestName() {
    const options = SPECIES_CATALOG[species].defaultNames;
    const currentIndex = options.indexOf(petName.trim());
    const nextName = options[(currentIndex + 1) % options.length];
    setPetName(nextName);
  }

  function handleToggleImport(nextImport: boolean) {
    setImportLocal(nextImport);
    if (nextImport && migrationCandidate) {
      setDisplayName(migrationCandidate.displayName);
      setSpecies(migrationCandidate.pet.species);
      setPetName(migrationCandidate.pet.name);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanDisplay = displayName.trim();
    const cleanPet = petName.trim();

    if (cleanDisplay.length < 2) {
      setError('Please enter a display name with at least 2 characters.');
      return;
    }
    if (cleanPet.length < 1) {
      setError('Please give your new companion a name.');
      return;
    }

    setError(null);
    void onComplete(cleanDisplay, cleanPet, species, Boolean(migrationCandidate && importLocal));
  }

  const candidateLevel = migrationCandidate ? getLevelInfo(migrationCandidate.pet.xp).level : 1;

  return (
    <div style={{ maxWidth: '680px', margin: '18px auto 0' }}>
      <section className="card" aria-labelledby="welcome-heading">
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <span
            style={{
              display: 'inline-block',
              padding: '5px 12px',
              borderRadius: '999px',
              background: 'var(--coral-soft)',
              color: '#a83c23',
              fontWeight: 800,
              fontSize: '0.84rem',
            }}
          >
            🐾 Welcome to Pawpularity
          </span>
          <h1
            id="welcome-heading"
            style={{ margin: '10px 0 6px', fontSize: '1.9rem', fontWeight: 800 }}
          >
            Adopt your own cozy companion
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Raise your pet, unlock milestones, and swap friendly visits using your unique Player ID.
          </p>
        </div>

        {isOnline && migrationCandidate && (
          <div className="card-soft" style={{ marginBottom: '18px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div>
                <strong>Import your local demo companion?</strong>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Found <strong>{migrationCandidate.pet.name}</strong> (Lv {candidateLevel},{' '}
                  {migrationCandidate.pet.xp} XP) saved in this browser. Your online account will
                  still receive a fresh database-verified Player ID.
                </div>
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={importLocal}
                  onChange={(e) => handleToggleImport(e.target.checked)}
                />
                <span>Import progress</span>
              </label>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="stack-col" noValidate>
          <div className="field-group">
            <label htmlFor="onboarding-display-name" className="field-label">
              Your display name
            </label>
            <input
              id="onboarding-display-name"
              type="text"
              className="text-input"
              maxLength={24}
              placeholder="e.g. Alex"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          <div className="field-group">
            <span className="field-label">Choose your companion</span>
            <div className="species-grid">
              {SPECIES_LIST.map((item) => {
                const selected = species === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="species-card"
                    aria-pressed={selected}
                    disabled={isSubmitting}
                    onClick={() => handleSelectSpecies(item.id)}
                  >
                    <PetAvatar
                      species={item.id}
                      mood={selected ? 'happy' : 'idle'}
                      name={item.label}
                      size={88}
                    />
                    <strong>{item.label}</strong>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {item.tagline}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label htmlFor="onboarding-pet-name" className="field-label">
                Name your {SPECIES_CATALOG[species].label}
              </label>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleSuggestName}
                disabled={isSubmitting}
              >
                ✨ Suggest name
              </button>
            </div>
            <input
              id="onboarding-pet-name"
              type="text"
              className="text-input"
              maxLength={24}
              placeholder="e.g. Mochi"
              value={petName}
              onChange={(e) => setPetName(e.target.value)}
              disabled={isSubmitting}
              required
            />
          </div>

          {(error || submitError) && (
            <div className="feedback-banner error" role="alert">
              <span>{error ?? submitError}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
            style={{ width: '100%', padding: '13px 20px', fontSize: '1.02rem' }}
          >
            {isSubmitting
              ? 'Creating your profile...'
              : `Adopt ${petName.trim() || 'Companion'} & Get My Player ID`}
          </button>

          {isOnline && onSignOut && (
            <div style={{ textAlign: 'center' }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={onSignOut}>
                Sign out
              </button>
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
