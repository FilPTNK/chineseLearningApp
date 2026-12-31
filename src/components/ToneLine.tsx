import { useId } from 'react';
import { toneOf } from '../lib/sounds';

/** How the pitch moves in each tone, left to right: high and level, rising, dipping, falling. */
const PATHS = ['M7 9H57', 'M7 25C24 26 38 21 57 7', 'M7 17C13 27 22 30 32 30C43 30 51 24 57 15', 'M7 7C24 8 41 16 57 31'];
const ENDS = [9, 7, 15, 31];

/**
 * The tone of a syllable as a line, so a beginner can see how the voice moves (the user's request). It grows stronger
 * the way it is read and ends in a dot. With `run` it draws itself along with the sound; change `run` to draw it again.
 */
export function ToneLine({ syllable, run = 0 }: { syllable: string; run?: number }) {
  const id = useId();
  const tone = toneOf(syllable) - 1;
  return (
    <svg className="tone-line" viewBox="0 0 64 38" aria-hidden="true">
      <defs>
        {/* Not in the units of the path: a level line has no height to measure. */}
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="7" x2="57" y1="0" y2="0">
          <stop className="tone-line__from" />
          <stop className="tone-line__to" offset="0.75" />
        </linearGradient>
      </defs>
      <path className="tone-line__guide" d="M4 7H60M4 31H60" />
      {run > 0 && <path className="tone-line__track" d={PATHS[tone]} />}
      <g key={run} className={run > 0 ? 'is-running' : undefined}>
        <path className="tone-line__path" d={PATHS[tone]} pathLength={1} stroke={`url(#${id})`} />
        <circle className="tone-line__end" cx="57" cy={ENDS[tone]} r="4" />
      </g>
    </svg>
  );
}
