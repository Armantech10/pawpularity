import { getLevelInfo, getMoodDisplay, SPECIES_CATALOG } from '../game/rules';
import type { PlayerProfile } from '../game/types';
import { PetAvatar } from './PetAvatar';
import { StatBar } from './StatBar';

interface PetStageCardProps {
  profile: PlayerProfile;
  isOwnPet: boolean;
  now: number;
}

export function PetStageCard({ profile, isOwnPet, now }: PetStageCardProps) {
  const { pet } = profile;
  const species = SPECIES_CATALOG[pet.species];
  const levelInfo = getLevelInfo(pet.xp);
  const moodDisplay = getMoodDisplay(pet, now);

  return (
    <section
      className="card"
      aria-label={`${pet.name}'s profile`}
      style={{ padding: '18px' }}
    >
      <div
        className="pet-stage"
        style={{
          background: `linear-gradient(180deg, ${species.softBg} 0%, #fffaf4 100%)`,
        }}
      >
        <div className="pet-stage-top">
          <span className="level-badge" aria-label={`Level ${levelInfo.level}`}>
            ✨ Level {levelInfo.level}
          </span>
          <span className={`mood-badge ${moodDisplay.badgeTone}`}>
            {moodDisplay.mood === 'happy' && '💛'}
            {moodDisplay.mood === 'hungry' && '🍪'}
            {moodDisplay.mood === 'playing' && '🧶'}
            {moodDisplay.mood === 'idle' && '🌿'}
            {' '}Mood: {moodDisplay.label}
          </span>
        </div>

        <div className="pet-figure-wrap">
          <PetAvatar species={pet.species} mood={moodDisplay.mood} name={pet.name} size={196} />
        </div>

        <h1 className="pet-name-heading">{pet.name}</h1>
        <p className="pet-subtitle">
          {species.label} •{' '}
          {isOwnPet
            ? `Cared for by ${profile.displayName}`
            : `Owned by ${profile.displayName} (${profile.id})`}
        </p>

        <div className="pet-speech" role="status" aria-live="polite">
          {moodDisplay.hint}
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
