import { useState } from 'react';

interface PlayerIdBadgeProps {
  playerId: string;
  label?: string;
  compact?: boolean;
}

export function PlayerIdBadge({ playerId, label = 'Your ID', compact = false }: PlayerIdBadgeProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(playerId);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <div className="id-pill" aria-label={`${label}: ${playerId}`}>
      {!compact && <span className="id-pill-label">{label}</span>}
      <code className="id-code">{playerId}</code>
      <button
        type="button"
        className="copy-chip"
        onClick={handleCopy}
        aria-label={`Copy player ID ${playerId}`}
      >
        {copied ? 'Copied!' : 'Copy'}
      </button>
    </div>
  );
}
