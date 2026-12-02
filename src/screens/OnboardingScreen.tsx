import { useState, type CSSProperties, type FormEvent } from 'react';
import bedroomRoom from '../assets/rooms/bedroom.webp';
import { Icon } from '../components/Icon';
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
    <div className="onboarding-layout onboarding-world">
      <section
        className="onboarding-preview"
        aria-label={`${petName || SPECIES_CATALOG[species].label} preview`}
        style={{ '--onboarding-room': `url(${bedroomRoom})` } as CSSProperties}
      >
        <div className="onboarding-preview-copy">
          <span className="eyebrow">Welcome to Pawpularity</span>
          <h1 id="welcome-heading">A cozy little world for your new best friend.</h1>
          <p>Care, play, and grow together in a home made for small moments.</p>
        </div>
        <div className="onboarding-preview-pet">
          <div className="onboarding-speech">{petName.trim() ? `Hi, I’m ${petName.trim()}!` : 'I can’t wait to meet you.'}</div>
          <PetAvatar
            species={species}
            mood="happy"
            name={petName.trim() || SPECIES_CATALOG[species].label}
            size={300}
          />
        </div>
      </section>

      <section className="adoption-panel" aria-labelledby="welcome-heading">
        <div className="adoption-heading">
          <span className="section-kicker">Choose your companion</span>
          <h2>Who’s coming home?</h2>
          <p>Pick a friend, add your names, and receive your unique Player ID.</p>
        </div>
        {isOnline && migrationCandidate && (
          <div className="onboarding-import">
            <div className="onboarding-import-row">
              <div>
                <strong>Import your local demo companion?</strong>
                <div className="onboarding-import-copy">
                  Found <strong>{migrationCandidate.pet.name}</strong> (Lv {candidateLevel},{' '}
                  {migrationCandidate.pet.xp} XP) saved in this browser. Your online account will
                  still receive a fresh database-verified Player ID.
                </div>
              </div>
              <label className="onboarding-import-toggle">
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
                      size={82}
                    />
                    <span className="species-copy"><strong>{item.label}</strong><small>{item.tagline}</small></span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field-group">
            <div className="field-label-row">
              <label htmlFor="onboarding-pet-name" className="field-label">
                Name your {SPECIES_CATALOG[species].label}
              </label>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleSuggestName}
                disabled={isSubmitting}
              >
                <Icon name="refresh" size={16} /> Suggest name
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
            className="btn btn-primary adoption-submit"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Creating your profile...'
              : `Adopt ${petName.trim() || 'Companion'} & Get My Player ID`}
          </button>

          {isOnline && onSignOut && (
            <div className="onboarding-signout">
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
