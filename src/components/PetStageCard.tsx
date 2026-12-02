import { getLevelInfo, getMoodDisplay, SPECIES_CATALOG } from '../game/rules';
import type { CSSProperties } from 'react';
import type { OwnerActionId, PlayerProfile } from '../game/types';
import { PetAvatar } from './PetAvatar';
import { StatBar } from './StatBar';

interface PetStageCardProps {
  profile: PlayerProfile;
  isOwnPet: boolean;
  now: number;
  reaction?: OwnerActionId | null;
}

const REACTION_COPY: Record<OwnerActionId, string> = {
  feed: 'That was delicious. Thank you!',
  pet: 'You always know the best spot.',
  play: 'Again, again! I almost caught it.',
  groom: 'Look at me—soft and splendid.',
};

export function PetStageCard({ profile, isOwnPet, now, reaction = null }: PetStageCardProps) {
  const { pet } = profile;
  const species = SPECIES_CATALOG[pet.species];
  const levelInfo = getLevelInfo(pet.xp);
  const moodDisplay = getMoodDisplay(pet, now);

  return (
    <section
      className="card"
      aria-label={`${pet.name}'s profile`}
      style={{ padding: '14px' }}
    >
      <div
        className="pet-stage"
        style={{ '--pet-accent': species.softBg } as CSSProperties}
      >
        <div className="pet-stage-top">
          <span className="level-badge" aria-label={`Level ${levelInfo.level}`}>
            Level {levelInfo.level}
          </span>
          <span className={`mood-badge ${moodDisplay.badgeTone}`}>
            <span className="mood-dot" /> {moodDisplay.label}
          </span>
        </div>

        <div className="pet-figure-wrap">
          <PetAvatar species={pet.species} mood={moodDisplay.mood} name={pet.name} size={238} reaction={reaction} />
        </div>

        <h1 className="pet-name-heading">{pet.name}</h1>
        <p className="pet-subtitle">
          {species.label} •{' '}
          {isOwnPet
            ? `Cared for by ${profile.displayName}`
            : `Owned by ${profile.displayName} (${profile.id})`}
        </p>

        <div className="pet-speech" role="status" aria-live="polite">
          {reaction ? REACTION_COPY[reaction] : moodDisplay.hint}
        </div>
      </div>

      <div className="stats-list">
        <StatBar label="Hunger" value={pet.hunger} tone="hunger" />
        <StatBar label="Happiness" value={pet.happiness} tone="happiness" />
        <StatBar
          label="Experience"
          value={levelInfo.currentLevelXp}
          max={levelInfo.xpForNextLevel}
          displayText={`${levelInfo.currentLevelXp} / ${levelInfo.xpForNextLevel} XP (${levelInfo.xpRemaining} to Lv ${levelInfo.level + 1})`}
          tone="xp"
        />
      </div>
    </section>
  );
}
