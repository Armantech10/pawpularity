import { useEffect, useRef, useState, type CSSProperties } from 'react';
import bedroomRoom from '../assets/rooms/bedroom.webp';
import { ActivityFeed } from '../components/ActivityFeed';
import { Icon } from '../components/Icon';
import { MilestonesCard } from '../components/MilestonesCard';
import { PetAvatar } from '../components/PetAvatar';
import { PlayerIdBadge } from '../components/PlayerIdBadge';
import {
  formatCooldown,
  getLevelInfo,
  getMoodDisplay,
  getOwnerActionCooldownMs,
  OWNER_ACTIONS,
} from '../game/rules';
import type { OwnerActionId, PlayerProfile } from '../game/types';

interface MyPetScreenProps {
  player: PlayerProfile;
  now: number;
  feedback: { type: 'success' | 'info' | 'error'; text: string } | null;
  onOwnerAction: (actionId: OwnerActionId) => void;
}

const ORDERED_ACTIONS: OwnerActionId[] = ['feed', 'pet', 'play', 'groom'];

export function MyPetScreen({ player, now, feedback, onOwnerAction }: MyPetScreenProps) {
  const [reaction, setReaction] = useState<OwnerActionId | null>(null);
  const reactionTimer = useRef<number | null>(null);

  useEffect(() => () => {
    if (reactionTimer.current) window.clearTimeout(reactionTimer.current);
  }, []);

  function runAction(actionId: OwnerActionId) {
    setReaction(actionId);
    if (reactionTimer.current) window.clearTimeout(reactionTimer.current);
    reactionTimer.current = window.setTimeout(() => setReaction(null), 1800);
    onOwnerAction(actionId);
  }
  const mood = getMoodDisplay(player.pet, now);
  const level = getLevelInfo(player.pet.xp);

  return (
    <div className="my-pet-play">
      <section
        className="my-pet-scene"
        aria-labelledby="my-pet-heading"
        style={{ '--home-scene': `url(${bedroomRoom})` } as CSSProperties}
      >
        <div className="room-lighting" aria-hidden="true" />
        <header className="my-pet-hud">
          <div className="pet-name-lockup">
            <span>Your companion</span>
            <h1 id="my-pet-heading">{player.pet.name}</h1>
            <small><span className="mood-dot" /> {mood.label} · Level {level.level}</small>
          </div>
          <PlayerIdBadge playerId={player.id} label="Share ID" />
        </header>

        <div className="home-meter-hud" aria-label="Pet status">
          <div><span>Food</span><strong>{player.pet.hunger}%</strong><i style={{ width: `${player.pet.hunger}%` }} /></div>
          <div><span>Happy</span><strong>{player.pet.happiness}%</strong><i style={{ width: `${player.pet.happiness}%` }} /></div>
          <div><span>Next level</span><strong>{level.currentLevelXp}/{level.xpForNextLevel}</strong><i style={{ width: `${level.progressPercent}%` }} /></div>
        </div>

        <div className="home-pet">
          <PetAvatar species={player.pet.species} mood={mood.mood} name={player.pet.name} size={410} reaction={reaction} />
          <div className="room-speech" role="status">{reaction ? reactionCopy(reaction) : mood.hint}</div>
        </div>

        <div className="home-action-dock" aria-labelledby="care-heading">
          <div className="dock-copy">
            <strong id="care-heading">Care for {player.pet.name}</strong>
            <span>Choose a moment together</span>
          </div>
          <div className="home-actions">
            {ORDERED_ACTIONS.map((actionId) => {
              const def = OWNER_ACTIONS[actionId];
              const cooldownMs = getOwnerActionCooldownMs(player.pet, actionId, now);
              const onCooldown = cooldownMs > 0;

              return (
                <button
                  key={actionId}
                  type="button"
                  className="action-tile"
                  disabled={onCooldown}
                  onClick={() => runAction(actionId)}
                >
                  <span className={`action-symbol action-${actionId}`} aria-hidden="true"><Icon name="sparkle" size={18} /></span>
                  <span className="home-action-label">
                    <strong>{def.label}</strong>
                    {onCooldown ? (
                      <span className="action-cooldown-tag">{formatCooldown(cooldownMs)}</span>
                    ) : (
                      <span className="action-xp-tag">+{def.xpGain} XP</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        {feedback && <div className={`scene-feedback ${feedback.type}`} role="status" aria-live="polite">{feedback.text}</div>}
      </section>

      <section className="pet-story-strip">
        <div><span className="eyebrow">Growing together</span><h2>{player.pet.name}’s story</h2></div>
        <p>Milestones and favorite moments from your time together.</p>
      </section>
      <div className="pet-journal-grid">
        <MilestonesCard xp={player.pet.xp} petName={player.pet.name} />
        <ActivityFeed entries={player.pet.activityHistory} petName={player.pet.name} now={now} />
      </div>
    </div>
  );
}

function reactionCopy(action: OwnerActionId): string {
  if (action === 'feed') return 'That was delicious. Thank you!';
  if (action === 'pet') return 'You found my favorite spot.';
  if (action === 'play') return 'Again! I almost caught it.';
  return 'Fresh, fluffy, and feeling fabulous.';
}
