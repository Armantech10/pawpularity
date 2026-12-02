interface StatBarProps {
  label: string;
  value: number;
  max?: number;
  displayText?: string;
  tone: 'hunger' | 'happiness' | 'xp';
}

export function StatBar({ label, value, max = 100, displayText, tone }: StatBarProps) {
  const clamped = Math.max(0, Math.min(max, value));
  const pct = max > 0 ? Math.round((clamped / max) * 100) : 0;

  return (
    <div>
      <div className="stat-row-header">
        <span>{label}</span>
        <span className="stat-value">{displayText ?? `${clamped}%`}</span>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div className={`progress-fill ${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
