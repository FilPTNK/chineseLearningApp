import { useState, type CSSProperties } from 'react';
import { t } from '../../lib/i18n';
import { JAMO } from '../../lib/jamo';
import { Icon } from '../Icon';

const DRAW_SECONDS = 0.55;

/** One letter on a practice grid. `accent` strokes are the new part; `animate` strokes draw in, one after another. */
function Glyph({ text, accent = [], animate = [], size = 'large' }: { text: string; accent?: number[]; animate?: number[]; size?: 'large' | 'small' }) {
  const shape = JAMO[text];
  if (!shape) return null;
  return (
    <svg className={`letter-svg letter-svg--${size}`} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path className="letter-svg__guide" d="M50 4 V96 M4 50 H96" />
      {shape.strokes.map((d, i) => {
        const order = animate.indexOf(i);
        return (
          <path
            key={i}
            d={d}
            pathLength={1}
            className={`letter-svg__stroke${accent.includes(i) ? ' is-new' : ''}${order >= 0 ? ' is-drawing' : ''}`}
            style={order >= 0 ? ({ '--delay': `${0.35 + order * DRAW_SECONDS}s` } as CSSProperties) : undefined}
          />
        );
      })}
    </svg>
  );
}

/** Describes the build for screen readers, e.g. "ㅑ is ㅏ with one more stroke." */
function description(text: string): string {
  const shape = JAMO[text];
  if (!shape?.from) return t('How to write {0}, stroke by stroke.', text);
  if (shape.how === 'combine') return t('{0} is {1} and {2} side by side.', text, shape.from, shape.with);
  if (shape.how === 'double') return t('{0} is {1} written twice.', text, shape.from);
  if (shape.how === 'pair') return t('{0} is the aspirated partner of {1}.', text, shape.from);
  const added = shape.added?.length ?? 0;
  return t('{0} is {1} with {2}.', text, shape.from, added === 1 ? t('one more stroke') : t('{0} more strokes', added));
}

/**
 * Shows how a letter is written. A letter built from one the learner knows shows that letter first,
 * then draws the new strokes in the accent color (ㅏ → ㅑ). Other letters draw stroke by stroke.
 * "Watch again" replays; under reduced motion nothing moves and the new strokes are simply colored.
 */
export function LetterBuild({ text }: { text: string }) {
  const [run, setRun] = useState(0);
  const shape = JAMO[text];
  if (!shape) return null;
  const all = shape.strokes.map((_, i) => i);
  const added = shape.added ?? [];

  return (
    <figure className="letter-build">
      <div className="letter-build__row" key={run} role="img" aria-label={description(text)}>
        {shape.from && (
          <>
            <span className="letter-build__from">
              <Glyph text={shape.from} size="small" />
              {shape.with && (
                <>
                  <span className="letter-build__plus" aria-hidden="true">
                    +
                  </span>
                  <Glyph text={shape.with} size="small" />
                </>
              )}
            </span>
            <Icon name="arrow" className="letter-build__arrow" />
          </>
        )}
        <Glyph text={text} accent={added} animate={shape.from ? added : all} />
      </div>
      {shape.note && <figcaption className="letter-build__note">{shape.note}</figcaption>}
      <button type="button" className="btn btn-soft letter-build__replay" onClick={() => setRun(run + 1)}>
        <Icon name="pen" />
        {t('Watch again')}
      </button>
    </figure>
  );
}
