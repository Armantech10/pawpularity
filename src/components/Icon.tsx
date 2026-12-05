import type { ReactNode } from 'react';

interface IconProps {
  name:
    | 'paw'
    | 'home'
    | 'rooms'
    | 'friends'
    | 'settings'
    | 'sparkle'
    | 'search'
    | 'history'
    | 'trophy'
    | 'bowl'
    | 'heart'
    | 'ball'
    | 'brush'
    | 'health'
    | 'sleep'
    | 'refresh'
    | 'lock'
    | 'logout'
    | 'play'
    | 'pause'
    | 'chevron-left'
    | 'chevron-right';
  size?: number;
}

const paths: Record<IconProps['name'], ReactNode> = {
  paw: <><circle cx="7" cy="6.5" r="2.3" /><circle cx="17" cy="6.5" r="2.3" /><circle cx="4.5" cy="12" r="2.2" /><circle cx="19.5" cy="12" r="2.2" /><path d="M12 10.5c-3.6 0-6.4 3.1-6.4 6.2 0 2.1 1.6 3.8 3.7 3.8 1 0 1.8-.5 2.7-.5s1.7.5 2.7.5c2.1 0 3.7-1.7 3.7-3.8 0-3.1-2.8-6.2-6.4-6.2Z" /></>,
  home: <path d="m3 11 9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9Z" />,
  rooms: <><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M8 20V9h8v11M8 13h8M12 9v11" /></>,
  friends: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2.4" /><path d="M3.5 20v-1.5A5.5 5.5 0 0 1 9 13h.2a5.5 5.5 0 0 1 5.5 5.5V20M15 14a4.7 4.7 0 0 1 5.5 4.6V20" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3A1.7 1.7 0 0 0 10 3V2.8h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" /></>,
  sparkle: <path d="m12 2 1.5 6.5L20 10l-6.5 1.5L12 18l-1.5-6.5L4 10l6.5-1.5L12 2Z" />,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>,
  history: <><path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.6" /><path d="M4 4v4.6h4.6M12 7v5l3 2" /></>,
  trophy: <><path d="M8 4h8v4c0 4-1.8 6-4 6s-4-2-4-6V4ZM9 20h6M12 14v6M8 6H4v2c0 2.2 1.8 4 4 4M16 6h4v2c0 2.2-1.8 4-4 4" /></>,
  bowl: <><path d="M4 11h16c0 5-3.2 8-8 8s-8-3-8-8Z" /><path d="M7 7c1.2-1.8 2.6-2.7 4-2.7M13 7c1.1-1.3 2.3-2 3.6-2" /></>,
  heart: <path d="M20.8 5.7a5.2 5.2 0 0 0-7.4 0L12 7.1l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4L12 21l8.8-7.9a5.2 5.2 0 0 0 0-7.4Z" />,
  ball: <><circle cx="12" cy="12" r="9" /><path d="M6.5 5.8c3.6 2.1 6.8 6.2 8.2 11.9M17.8 6.3c-3 1.4-6.9 5.1-9.2 10.8" /></>,
  brush: <><path d="m4 20 8-8" /><path d="m10 6 3-3 8 8-3 3Z" /><path d="m7 17 3 3M10 14l3 3" /></>,
  health: <><path d="M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11Z" /><path d="M8 12h2.5l1.2-2.5 1.7 5 1.1-2.5H17" /></>,
  sleep: <><path d="M5 7h6l-6 6h6M14 4h5l-5 5h5" /><path d="M7 18h10" /></>,
  refresh: <><path d="M20 7v5h-5" /><path d="M18.2 15.5A8 8 0 1 1 19.6 9" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>,
  play: <path d="m7 5 11 7-11 7V5Z" />,
  pause: <><rect x="7" y="5" width="3.5" height="14" rx="1" /><rect x="13.5" y="5" width="3.5" height="14" rx="1" /></>,
  'chevron-left': <path d="m15 18-6-6 6-6" />,
  'chevron-right': <path d="m9 18 6-6-6-6" />,
};

export function Icon({ name, size = 20 }: IconProps) {
  return <svg className="ui-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
