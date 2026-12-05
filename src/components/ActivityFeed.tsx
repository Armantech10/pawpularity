import type { ActivityEntry } from '../game/types';
import { Icon } from './Icon';

interface ActivityFeedProps {
  entries: ActivityEntry[];
  petName: string;
  now: number;
}

const ACTION_ICONS: Record<
  ActivityEntry['action'],
  'bowl' | 'heart' | 'ball' | 'brush' | 'home' | 'trophy'
> = {
  feed: 'bowl',
  pet: 'heart',
  play: 'ball',
  groom: 'brush',
  visit_pat: 'heart',
  visit_treat: 'bowl',
  adopt: 'home',
  milestone: 'trophy',
};

function formatRelativeTime(timestamp: number, now: number): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export function ActivityFeed({ entries, petName, now }: ActivityFeedProps) {
  return (
    <section className="card" aria-labelledby="activity-heading">
      <h2 id="activity-heading" className="section-heading">
        <Icon name="history" /> Recent moments
      </h2>

      {entries.length === 0 ? (
        <div className="card-soft" style={{ marginTop: '14px', textAlign: 'center' }}>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
            No recorded moments for {petName} yet. Care actions and friend visits will appear here!
          </p>
        </div>
      ) : (
        <ul className="activity-list">
          {entries.slice(0, 12).map((entry) => (
            <li key={entry.id} className="activity-item">
              <span className="activity-icon" aria-hidden="true">
                <Icon name={ACTION_ICONS[entry.action]} size={16} />
              </span>
              <div className="activity-body">
                <p className="activity-summary">{entry.summary}</p>
                <div className="activity-meta">
                  <span>{formatRelativeTime(entry.timestamp, now)}</span>
                  {entry.isVisitor && <span className="visitor-chip">Visitor</span>}
                  {entry.xpDelta > 0 && (
                    <span style={{ fontWeight: 700, color: 'var(--plum)' }}>
                      +{entry.xpDelta} XP
                    </span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
