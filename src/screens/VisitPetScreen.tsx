import { ActivityFeed } from '../components/ActivityFeed';
import { Icon } from '../components/Icon';
import { MilestonesCard } from '../components/MilestonesCard';
import { PetStageCard } from '../components/PetStageCard';
import { PlayerIdBadge } from '../components/PlayerIdBadge';
import {
  formatCooldown,
  getVisitorActionCooldownMs,
  VISITOR_ACTIONS,
} from '../game/rules';
import type { PlayerProfile, VisitorActionId } from '../game/types';

interface VisitPetScreenProps {
  visitStatus: 'loading' | 'not_found' | 'private' | 'found';
  targetPlayer: PlayerProfile | null;
  privatePlayerId?: string;
  currentPlayer: PlayerProfile;
  isFriend: boolean;
  now: number;
  feedback: { type: 'success' | 'info' | 'error'; text: string } | null;
  onBack: () => void;
  onAddFriend: (id: string) => void | Promise<void>;
  onRemoveFriend: (id: string) => void | Promise<void>;
  onVisitorAction: (targetId: string, actionId: VisitorActionId) => void | Promise<void>;
}

const VISITOR_ACTION_ORDER: VisitorActionId[] = ['visit_pat', 'visit_treat'];

export function VisitPetScreen({
  visitStatus,
  targetPlayer,
  privatePlayerId,
  currentPlayer,
  isFriend,
  now,
  feedback,
  onBack,
  onAddFriend,
  onRemoveFriend,
  onVisitorAction,
}: VisitPetScreenProps) {
  if (visitStatus === 'loading') {
    return (
      <section className="card" style={{ maxWidth: '580px', margin: '0 auto', textAlign: 'center' }}>
        <p style={{ margin: '12px 0', color: 'var(--text-secondary)', fontWeight: 700 }}>
          Visiting pet garden...
        </p>
      </section>
    );
  }

  if (visitStatus === 'private' || (targetPlayer && !targetPlayer.isPublic && targetPlayer.id !== currentPlayer.id)) {
    const shownId = privatePlayerId ?? targetPlayer?.id ?? '';
    return (
      <section className="card" style={{ maxWidth: '580px', margin: '0 auto', textAlign: 'center' }}>
        <div className="private-lock-badge" aria-hidden="true">
          <Icon name="lock" size={24} />
        </div>
        <h1 style={{ margin: '0 0 8px', fontSize: '1.45rem' }}>
          This pet garden is private
        </h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '18px' }}>
          {shownId ? (
            <>
              Player <code>{shownId}</code> has turned off public visits in their settings.
            </>
          ) : (
            'This player has turned off public visits in their settings.'
          )}
        </p>
        <button type="button" className="btn btn-primary" onClick={onBack}>
          <Icon name="chevron-left" size={16} /> Back to Friends
        </button>
      </section>
    );
  }

  if (visitStatus === 'not_found' || !targetPlayer) {
    return (
      <section className="card" style={{ maxWidth: '580px', margin: '0 auto', textAlign: 'center' }}>
        <h1 style={{ margin: '0 0 8px' }}>Pet profile not found</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '18px' }}>
          We couldn’t find a player with that ID.
        </p>
        <button type="button" className="btn btn-primary" onClick={onBack}>
          ← Back to Friends
        </button>
      </section>
    );
  }

  return (
    <div className="stack-col">
      <div className="page-intro">
        <span className="eyebrow">A friendly visit</span>
        <h1>Welcome to {targetPlayer.pet.name}’s place</h1>
        <p>Owned by {targetPlayer.displayName}. Leave a little kindness before you go.</p>
      </div>
      <div
        className="card"
        style={{
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
            <Icon name="chevron-left" size={16} /> Back to Friends
          </button>
          <span style={{ fontWeight: 700, color: 'var(--text-secondary)' }}>
            Visiting <strong>{targetPlayer.displayName}</strong>
          </span>
          <PlayerIdBadge playerId={targetPlayer.id} label="Player ID" compact />
        </div>

        {targetPlayer.id !== currentPlayer.id && (
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              void (isFriend ? onRemoveFriend(targetPlayer.id) : onAddFriend(targetPlayer.id))
            }
          >
            {isFriend ? '✓ Friends (Remove)' : '+ Add Friend'}
          </button>
        )}
      </div>

      <div className="dashboard-grid">
        <div className="stack-col">
          <PetStageCard
            profile={targetPlayer}
            isOwnPet={targetPlayer.id === currentPlayer.id}
            now={now}
          />

          <section className="card" aria-labelledby="visitor-actions-heading">
            <h2 id="visitor-actions-heading" className="section-heading">
              Visit moments
            </h2>
            <p style={{ margin: '6px 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              Send {targetPlayer.pet.name} a friendly hello! Your visit is recorded in their activity
              history.
            </p>

            <div className="actions-grid">
              {VISITOR_ACTION_ORDER.map((actionId) => {
                const def = VISITOR_ACTIONS[actionId];
                const cooldownMs = getVisitorActionCooldownMs(
                  targetPlayer.pet,
                  currentPlayer.id,
                  actionId,
                  now,
                );
                const onCooldown = cooldownMs > 0;

                return (
                  <button
                    key={actionId}
                    type="button"
                    className="action-tile"
                    disabled={onCooldown}
                    onClick={() => void onVisitorAction(targetPlayer.id, actionId)}
                  >
                    <div className="action-tile-top">
                      <span className="action-title">
                        <span className="action-symbol" aria-hidden="true">
                          <Icon name={actionId === 'visit_pat' ? 'heart' : 'bowl'} size={17} />
                        </span>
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
          <MilestonesCard xp={targetPlayer.pet.xp} petName={targetPlayer.pet.name} />
          <ActivityFeed
            entries={targetPlayer.pet.activityHistory}
            petName={targetPlayer.pet.name}
            now={now}
          />
        </div>
      </div>
    </div>
  );
}
