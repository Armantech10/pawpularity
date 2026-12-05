import { getLevelInfo, getMilestoneProgress, MILESTONES } from '../game/rules';
import { StatBar } from './StatBar';
import { Icon } from './Icon';

interface MilestonesCardProps {
  xp: number;
  petName: string;
}

export function MilestonesCard({ xp, petName }: MilestonesCardProps) {
  const levelInfo = getLevelInfo(xp);
  const { unlocked, nextMilestone, progressPercent } = getMilestoneProgress(xp);
  const unlockedIds = new Set(unlocked.map((m) => m.id));

  return (
    <section className="card" aria-labelledby="milestones-heading">
      <h2 id="milestones-heading" className="section-heading">
        <Icon name="trophy" /> Milestones
      </h2>

      {nextMilestone ? (
        <div className="milestone-next">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '8px', alignItems: 'center' }}>
            <strong>
              Next: {nextMilestone.badge} {nextMilestone.title}
            </strong>
            <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--plum)' }}>
              Lv {nextMilestone.levelRequired}
            </span>
          </div>
          <p style={{ margin: '4px 0 10px', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {nextMilestone.description}
          </p>
          <StatBar
            label={`Progress from Level ${levelInfo.level}`}
            value={progressPercent}
            max={100}
            displayText={`${progressPercent}%`}
            tone="xp"
          />
        </div>
      ) : (
        <div className="milestone-next">
          <strong>All milestones unlocked</strong>
          <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {petName} has reached every cozy milestone!
          </p>
        </div>
      )}

      <div className="milestone-chips" aria-label="Milestone badges">
        {MILESTONES.map((milestone) => {
          const isUnlocked = unlockedIds.has(milestone.id);
          return (
            <span
              key={milestone.id}
              className={`milestone-chip${isUnlocked ? '' : ' locked'}`}
              title={`${milestone.title} (Level ${milestone.levelRequired}): ${milestone.description}`}
            >
              <span className="milestone-badge-icon" aria-hidden="true">
                <Icon name={isUnlocked ? 'trophy' : 'sparkle'} size={13} />
              </span>
              <span>{milestone.title}</span>
              <span className="milestone-level-tag">
                Lv {milestone.levelRequired}
              </span>
            </span>
          );
        })}
      </div>
    </section>
  );
}
