import type { CSSProperties } from 'react';
import type { FlameColor } from '../lib/rewards';

/** Our own drawings for streaks, pearls and leagues. Always decorative: pair them with text or an aria-label. */
const art = (viewBox = '0 0 24 24') => ({ viewBox, 'aria-hidden': true, focusable: false }) as const;

export function Flame({ color, off, className = '' }: { color?: FlameColor; off?: boolean; className?: string }) {
  return (
    <svg {...art()} className={`flame${color ? ` flame--${color}` : ''}${off ? ' is-off' : ''} ${className}`.trim()}>
      <path className="flame__outer" d="M12 22.5c4.8 0 8-3.2 8-7.7 0-5.6-5.3-7.4-5.6-13.3-3.3 1.7-5.2 4.7-5.2 8-1.2-.7-2-1.9-2.2-3.4C5 8.3 4 11.3 4 14.7c0 4.6 3.2 7.8 8 7.8z" />
      <path className="flame__inner" d="M12 20.5c2.5 0 4.2-1.7 4.2-4 0-2.7-2.3-3.7-2.9-6.3-2.4 1.5-5.5 3.5-5.5 6.5 0 2.2 1.7 3.8 4.2 3.8z" />
    </svg>
  );
}

export function Pearl({ className = '' }: { className?: string }) {
  return (
    <svg {...art()} className={`pearl ${className}`.trim()}>
      <circle className="pearl__rim" cx="12" cy="12" r="10" />
      <circle className="pearl__body" cx="12" cy="12" r="8.4" />
      <path className="pearl__shade" d="M19.7 9.2a8.4 8.4 0 0 1-12.9 9.4A9.5 9.5 0 0 0 19.7 9.2z" />
      <ellipse className="pearl__light" cx="9" cy="8.3" rx="2.9" ry="1.9" transform="rotate(-35 9 8.3)" />
    </svg>
  );
}

export function Shield({ className = '' }: { className?: string }) {
  return (
    <svg {...art()} className={`shield ${className}`.trim()}>
      <path className="shield__body" d="M12 1.5 20.5 4.5v6.7c0 5.3-3.4 9.3-8.5 11.3-5.1-2-8.5-6-8.5-11.3V4.5z" />
      <path className="shield__flame" d="M12 18c2.7 0 4.5-1.8 4.5-4.3 0-3.1-3-4.2-3.2-7.5-1.8 1-2.9 2.6-2.9 4.5-.7-.4-1.1-1-1.2-1.9-1.1 1.2-1.7 2.9-1.7 4.8C7.5 16.2 9.3 18 12 18z" />
    </svg>
  );
}

export function Bolt({ className = '' }: { className?: string }) {
  return (
    <svg {...art()} className={`bolt ${className}`.trim()}>
      <path d="M13.5 1.5 4 13.6h6.5L9 22.5l10.5-12.9h-6.8z" />
    </svg>
  );
}

/** A quest chest: shut, ready to open, or empty. */
export function Chest({ state }: { state: 'open' | 'ready' | 'collected' }) {
  return (
    <svg {...art('0 0 48 40')} className={`chest is-${state}`}>
      {state === 'collected' ? <path className="chest__lid" d="M6 12 9 2h30l3 10z" /> : <path className="chest__lid" d="M4 18v-4C4 7.4 9.4 3 16 3h16c6.6 0 12 4.4 12 11v4z" />}
      <path className="chest__box" d="M4 19h40v15a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" />
      <path className="chest__band" d="M11 19h4v18h-4z M33 19h4v18h-4z" />
      <rect className="chest__lock" x="20" y="16" width="8" height="10" rx="2" />
    </svg>
  );
}

/** A league's emblem: a globe on a ribbon, in the league's own color. */
export function LeagueGlobe({ tier, off }: { tier: number; off?: boolean }) {
  return (
    <svg {...art('0 0 48 56')} className={`league-globe${off ? ' is-off' : ''}`} style={{ '--tier': `var(--league-${tier})` } as CSSProperties}>
      <path className="league-globe__ribbon" d="M14 34 9 54l8-4 5 5 4-17z M34 34l5 20-8-4-5 5-4-17z" />
      <circle className="league-globe__ball" cx="24" cy="22" r="19" />
      <path className="league-globe__lines" d="M5 22h38 M8.5 11.5h31 M8.5 32.5h31 M24 3c-12 11-12 27 0 38 M24 3c12 11 12 27 0 38" />
    </svg>
  );
}
