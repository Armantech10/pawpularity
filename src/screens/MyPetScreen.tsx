import { ActivityFeed } from '../components/ActivityFeed';
import { MilestonesCard } from '../components/MilestonesCard';
import { PetStageCard } from '../components/PetStageCard';
import { PlayerIdBadge } from '../components/PlayerIdBadge';
import {
  formatCooldown,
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
  return (
    <div className="dashboard-grid">
      <div className="stack-col">
        <PetStageCard profile={player} isOwnPet now={now} />

        <section className="card" aria-labelledby="care-heading">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <h2 id="care-heading" className="section-heading">
              🌿 Care Actions
            </h2>
            <PlayerIdBadge playerId={player.id} label="Share ID" />
          </div>

          <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            Keep {player.pet.name} cozy and cheerful. Gentle cooldowns keep care balanced.
          </p>

          <div className="actions-grid">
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
                  onClick={() => onOwnerAction(actionId)}
                >
                  <div className="action-tile-top">
                    <span className="action-title">
                      <span aria-hidden="true">{def.icon}</span>
                      <span>{def.label}</span>
                    </span>
                    {onCooldown ? (
                      <span className="action-cooldown-tag">{formatCooldown(cooldownMs)}</span>
                    ) : (
                      <span className="action-xp-tag">+{def.xpGain} XP</span>
                    )}
                  </div>
                  <span className="action-desc">{def.description}</span>
                </button>
              );
            })}
          </div>

          {feedback && (
            <div className={`feedback-banner ${feedback.type}`} role="status" aria-live="polite">
              <span>{feedback.text}</span>
            </div>
          )}
        </section>
      </div>

      <div className="stack-col">
        <MilestonesCard xp={player.pet.xp} petName={player.pet.name} />
        <ActivityFeed entries={player.pet.activityHistory} petName={player.pet.name} now={now} />
      </div>
    </div>
  );
}
