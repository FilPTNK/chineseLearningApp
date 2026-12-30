import type { ReactNode } from 'react';
import { Icon } from './Icon';
import type { Lamps } from './LessonTower';

/** The Korean roadmap is a concert seen from above. Our own generic drawings: no real group, logo or light stick. */

interface StickProps {
  /** A lesson number or a letter. A finished stick shows a check instead. */
  mark: ReactNode;
  lang?: string;
  done: boolean;
  /** One stretch of the ring around the globe for each part of the lesson. */
  lamps?: Lamps;
  /** Plays the lighting of the last stretch; when that was the last part, the whole stick lights up after it. */
  lighting?: boolean;
  children?: ReactNode;
}

/** A light stick: a lesson on the roadmap and at the end of a part. Same props as LessonTower. Decoration only. */
export function Lightstick({ mark, lang, done, lamps, lighting, children }: StickProps) {
  const long = typeof mark === 'string' && [...mark].length > 1 && !/^\d+$/.test(mark);
  const face = (check: boolean) => (
    <span className={`tower__mark${long && !check ? ' is-long' : ''}`} lang={lang}>
      {check ? <Icon name="check" /> : mark}
    </span>
  );
  return (
    <span className={`tower stick${done ? ' is-gold' : ''}${lighting ? ' is-lighting' : ''}`} aria-hidden="true">
      <StickDrawing lamps={lamps} />
      {face(done)}
      {lighting && done && (
        <span className="tower__before">
          <StickDrawing lamps={lamps} />
          {face(false)}
        </span>
      )}
      {children}
    </span>
  );
}

const RING = 36;
const at = (turn: number) => {
  const a = (turn - 0.25) * 2 * Math.PI;
  return `${(44 + RING * Math.cos(a)).toFixed(2)} ${(42 + RING * Math.sin(a)).toFixed(2)}`;
};

function StickDrawing({ lamps }: { lamps?: Lamps }) {
  const total = lamps?.total ?? 0;
  const gap = 0.022;
  return (
    <svg viewBox="0 0 88 114">
      <ellipse className="tower__shadow" cx="48" cy="110" rx="17" ry="5" />
      <g className="tower__top">
        <circle className="stick__glow" cx="44" cy="42" r="46" />
        <path className="stick__handle" d="M36 78H52L50 106a4 4 0 0 1-4 4H42a4 4 0 0 1-4-4Z" />
        <path className="stick__grip" d="M39.5 92H48.5M40 98H48" />
        <path className="stick__collar" d="M32 70H56L53 81H35Z" />
        <circle className="stick__globe" cx="44" cy="42" r="30" />
        <path className="stick__shine" d="M24 36A21 21 0 0 1 37 22" />
        {Array.from({ length: total }, (_, i) => {
          const lit = i < lamps!.done;
          return (
            <path
              key={i}
              className={`stick__part${lit ? ' is-lit' : ''}${i === lamps!.done - 1 ? ' is-last' : ''}`}
              d={`M${at(i / total + gap)}A${RING} ${RING} 0 ${1 / total > 0.55 ? 1 : 0} 1 ${at((i + 1) / total - gap)}`}
            />
          );
        })}
      </g>
    </svg>
  );
}

/** The stage at the head of a unit. Its screen shows a letter or word from the unit; the beams come on when it is done. */
export function Stage({ screen }: { screen: string }) {
  return (
    <svg className="gate__tower" viewBox="0 0 240 122" aria-hidden="true">
      <g className="gate__loft">
        <path className="stage__beams" d="M44 24 6 122H74ZM84 24 56 122H112ZM156 24 128 122H184ZM196 24 166 122H234Z" />
        <path className="stage__truss" d="M18 122V10H222V122M18 20H222M30 10 40 20 50 10 60 20 70 10 80 20 90 10 100 20 110 10 120 20 130 10 140 20 150 10 160 20 170 10 180 20 190 10 200 20 210 10" />
      </g>
      <g className="gate__hall">
        <rect className="stage__frame" x="56" y="30" width="128" height="84" rx="8" />
        <rect className="stage__screen" x="61" y="35" width="118" height="74" rx="5" />
        <text className="stage__glyph" lang="ko" x="120" y="73" textAnchor="middle" dominantBaseline="central" fontSize={[...screen].length > 1 ? 42 : 56}>
          {screen}
        </text>
        {[24, 188].map((x) => (
          <g key={x}>
            <rect className="stage__speaker" x={x} y="58" width="28" height="64" rx="4" />
            <circle className="stage__cone" cx={x + 14} cy="75" r="8" />
            <circle className="stage__cone" cx={x + 14} cy="101" r="10" />
          </g>
        ))}
      </g>
      <g className="gate__loft">
        <path className="stage__lights" d="M44 18V25M84 18V25M156 18V25M196 18V25" />
      </g>
    </svg>
  );
}
