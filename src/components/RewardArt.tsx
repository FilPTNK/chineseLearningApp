import { useId, type CSSProperties } from 'react';
import type { FlameColor } from '../lib/rewards';

/** Our own drawings for streaks, coins and leagues. Always decorative: pair them with text or an aria-label. */
const art = (viewBox = '0 0 24 24') => ({ viewBox, 'aria-hidden': true, focusable: false }) as const;

/** A gradient from top to bottom; its colors come from the style sheet. Ids are per drawing, as a hidden one can't be shared. */
function useFade(name: string) {
  const id = `${name}${useId().replace(/\W/g, '')}`;
  const fade = (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop className={`${name}-from`} offset="0.1" />
      <stop className={`${name}-to`} offset="0.95" />
    </linearGradient>
  );
  return [fade, `url(#${id})`] as const;
}

export function Flame({ color, off, className = '' }: { color?: FlameColor; off?: boolean; className?: string }) {
  const [fade, fill] = useFade('flame');
  return (
    <svg {...art()} className={`flame${color ? ` flame--${color}` : ''}${off ? ' is-off' : ''} ${className}`.trim()}>
      {fade}
      <path fill={fill} d="M12.6 1c.5 3.6 2.6 5.3 4.4 7.5 1.7 2 3.2 4 3.2 6.8 0 4.6-3.6 7.9-8.2 7.9s-8.2-3.2-8.2-7.7c0-3.1 1.5-5.7 3.3-7.6.5 1.4 1.2 2.4 2.2 3C9.3 6.8 10.2 3.2 12.6 1z" />
      <path className="flame__inner" d="M12.3 10.8c.4 2.3 3.8 3.3 3.8 6.5 0 2.3-1.8 3.9-4.1 3.9s-4.1-1.6-4.1-3.8c0-1.7.8-2.9 1.8-3.8.3.7.7 1.1 1.2 1.3-.1-1.7.4-3.1 1.4-4.1z" />
      <path className="art-shine" d="M6.1 12.8c-.6 1.3-.7 2.6-.3 3.9" />
    </svg>
  );
}

/** An old bronze coin with a square hole, as used in both China and Korea. */
export function Coin({ className = '' }: { className?: string }) {
  const [fade, fill] = useFade('coin');
  return (
    <svg {...art()} className={`coin ${className}`.trim()}>
      {fade}
      <path className="coin__edge" fillRule="evenodd" d="M12 .8a11.2 11.2 0 1 0 0 22.4 11.2 11.2 0 0 0 0-22.4zM8.2 8.2h7.6v7.6H8.2z" />
      <path fill={fill} fillRule="evenodd" d="M12 2.3a9.7 9.7 0 1 0 0 19.4 9.7 9.7 0 0 0 0-19.4zM7.4 7.4h9.2v9.2H7.4z" />
      <path className="coin__rim" d="M4.6 9.2a8 8 0 0 1 4.6-4.6" />
      <path className="coin__marks" d="M10.7 4.9h2.6M12 3.9v2.3M10.7 19.1h2.6M10.9 17.9h2.2M4.9 10.9v2.2M6 10.7v2.6M18 10.7v2.6M19.1 10.9v2.2" />
    </svg>
  );
}

export function Shield({ className = '' }: { className?: string }) {
  return (
    <svg {...art()} className={`shield ${className}`.trim()}>
      <path className="shield__body" d="M12 1.2c2.3 1.9 5 2.9 8.3 3 .4 0 .7.4.7.8v6.2c0 5.3-3.3 9.3-9 11.6-5.7-2.3-9-6.3-9-11.6V5c0-.4.3-.8.7-.8 3.3-.1 6-1.1 8.3-3z" />
      <path className="shield__half" d="M12 1.2v21.6c5.7-2.3 9-6.3 9-11.6V5c0-.4-.3-.8-.7-.8-3.3-.1-6-1.1-8.3-3z" />
      <path className="shield__flame" d="M12 18c2.7 0 4.5-1.8 4.5-4.3 0-3.1-3-4.2-3.2-7.5-1.8 1-2.9 2.6-2.9 4.5-.7-.4-1.1-1-1.2-1.9-1.1 1.2-1.7 2.9-1.7 4.8C7.5 16.2 9.3 18 12 18z" />
    </svg>
  );
}

export function Bolt({ className = '' }: { className?: string }) {
  const [fade, fill] = useFade('bolt');
  return (
    <svg {...art()} className={`bolt ${className}`.trim()}>
      {fade}
      <path fill={fill} d="M14 1.3 3.9 12.7c-.7.8-.1 2 .9 2h4.6l-1.8 6.8c-.3 1.2 1.2 2 2 1.1L20.1 11.2c.7-.8.1-2-.9-2h-4.5L16 2.4c.2-1.2-1.2-2-2-1.1z" />
      <path className="bolt__light" d="M14 1.3 3.9 12.7c-.7.8-.1 2 .9 2h4.6l5.3-5.5L16 2.4c.2-1.2-1.2-2-2-1.1z" />
    </svg>
  );
}

/** A quest chest: shut, ready to open, or empty. */
export function Chest({ state }: { state: 'open' | 'ready' | 'collected' }) {
  const open = state === 'collected';
  return (
    <svg {...art('0 0 56 48')} className={`chest is-${state}`}>
      {open ? (
        <>
          <path className="chest__lid" d="M7 20 10 5.5A3 3 0 0 1 13 3h30a3 3 0 0 1 3 2.5L49 20z" />
          <path className="chest__inside" d="M8 20h40v6H8z" />
        </>
      ) : (
        <path className="chest__lid" d="M5 23v-5C5 9.5 11 4 19 4h18c8 0 14 5.5 14 14v5z" />
      )}
      <path className="chest__box" d="M5 23h46v17a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" />
      <path className="chest__dark" d="M5 36h46v4a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z" />
      <path className="chest__band" d={open ? 'M5 23h46v4H5z M12 23h5v21h-5z M39 23h5v21h-5z' : 'M5 21h46v5H5z M12 6.3q2.4-1.6 5-2.1V44h-5z M39 4.2q2.6.5 5 2.1V44h-5z'} />
      <rect className="chest__lock" x="22.5" y="18" width="11" height="13" rx="3" />
      <path className="chest__key" d="M28 22a1.8 1.8 0 0 1 1 3.3V28h-2v-2.7a1.8 1.8 0 0 1 1-3.3z" />
    </svg>
  );
}

/** The month's challenge: a calendar page with a star to fill. */
export function MonthArt() {
  return (
    <svg {...art('0 0 56 56')} className="month-art">
      <rect className="month-art__back" x="6" y="11" width="44" height="41" rx="9" />
      <rect className="month-art__page" x="6" y="8" width="44" height="41" rx="9" />
      <path className="month-art__top" d="M15 8h26a9 9 0 0 1 9 9v4H6v-4a9 9 0 0 1 9-9z" />
      <path className="month-art__rings" d="M18 4v8M38 4v8" />
      <path className="month-art__star" d="m28 24.5 3.1 6.2 6.9 1-5 4.8 1.2 6.8-6.2-3.2-6.2 3.2L23 36.5l-5-4.8 6.9-1z" />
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
