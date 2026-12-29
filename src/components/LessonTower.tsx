import type { ReactNode } from 'react';
import { Icon } from './Icon';

/** The parts of a lesson: one lamp each, lit from left to right as they are done. */
export interface Lamps {
  done: number;
  total: number;
}

interface Props {
  /** A lesson number. A finished tower shows a check instead. */
  mark: ReactNode;
  lang?: string;
  done: boolean;
  /** Lessons studied in one go have none, and keep three plain windows. */
  lamps?: Lamps;
  /** Plays the lighting of the last lamp; when that was the last part, the tower turns gold after it. */
  lighting?: boolean;
  children?: ReactNode;
}

/** A beacon tower of the Great Wall: a lesson on the roadmap, on its own page and at the end of a part. Decoration only. */
export function LessonTower({ mark, lang, done, lamps, lighting, children }: Props) {
  const turning = Boolean(lighting && done);
  return (
    <span className={`tower${lamps ? ' has-lamps' : ''}${done ? ' is-gold' : ''}${lighting ? ' is-lighting' : ''}`} aria-hidden="true">
      <TowerDrawing lamps={lamps} />
      <span className="tower__mark" lang={lang}>
        {done ? <Icon name="check" /> : mark}
      </span>
      {/* The tower as it was, in plain stone, fading away. */}
      {turning && (
        <span className="tower__before">
          <TowerDrawing lamps={lamps} />
          <span className="tower__mark" lang={lang}>
            {mark}
          </span>
        </span>
      )}
      {children}
    </span>
  );
}

function TowerDrawing({ lamps }: { lamps?: Lamps }) {
  return (
    <svg viewBox={lamps ? '0 0 88 114' : '0 0 88 104'}>
      <rect className="tower__shadow" x="16" y="26" width="76" height={lamps ? 88 : 78} rx="10" />
      {lamps ? (
        <>
          <path className="tower__side" d="M5 58H83V106a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8Z" />
          <path className="tower__seams" d="M5 82H83" />
          <LampRow {...lamps} />
        </>
      ) : (
        <>
          <path className="tower__side" d="M5 58H83V92a8 8 0 0 1-8 8H13a8 8 0 0 1-8-8Z" />
          <path className="tower__seams" d="M5 80H83M5 90H83M24 74V80M62 74V80M14 80V90M44 80V90M74 80V90M30 90V100M58 90V100" />
          <path className="tower__windows" d="M20 96V88a5 5 0 0 1 10 0V96ZM39 96V88a5 5 0 0 1 10 0V96ZM58 96V88a5 5 0 0 1 10 0V96Z" />
        </>
      )}
      <g className="tower__top">
        <rect className="tower__merlons" x="6" y="8" width="76" height="66" rx="7" />
        <rect className="tower__parapet" x="8" y="10" width="72" height="62" rx="6" />
        <rect className="tower__floor" x="15" y="17" width="58" height="48" rx="4" />
      </g>
    </svg>
  );
}

function LampRow({ done, total }: Lamps) {
  const step = 76 / total;
  const half = Math.min(8, step / 2 - 2);
  return (
    <>
      {Array.from({ length: total }, (_, i) => (
        <Lamp key={i} x={6 + step * (i + 0.5)} half={half} lit={i < done} last={i === done - 1} />
      ))}
    </>
  );
}

/** An arched window, 28 units tall: dark until its part is done, then lit. Plain on purpose, no flame. */
function Lamp({ x, half, lit, last }: { x: number; half: number; lit: boolean; last: boolean }) {
  return (
    <g className={`lamp${lit ? ' is-lit' : ''}${last ? ' is-last' : ''}`}>
      <path className="lamp__window" d={`M${x - half} 109V${84 + half}a${half} ${half} 0 0 1 ${half * 2} 0V109Z`} />
    </g>
  );
}

/** One lamp by itself, for a part in the lesson's list. */
export const PartLamp = ({ lit }: { lit: boolean }) => (
  <svg className="part-lamp" viewBox="0 78 32 36" aria-hidden="true">
    <Lamp x={16} half={9} lit={lit} last={false} />
  </svg>
);
