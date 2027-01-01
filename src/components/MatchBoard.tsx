import { useEffect, useState } from 'react';
import { t } from '../lib/i18n';
import type { MatchPair } from '../lib/hangulQuiz';
import { playSfx } from '../lib/sfx';

interface Props {
  pairs: MatchPair[];
  /** The meanings in the order shown. */
  meanings: string[];
  lang: string;
  /** Called once every pair is found. `clean` is true when no wrong pair was tried. */
  onDone: (clean: boolean) => void;
}

type Side = 'word' | 'meaning';
interface Tile {
  side: Side;
  at: number;
}

/**
 * Words on the left, meanings on the right: pick one of each, in either order. A wrong pair can be tried again.
 * Number keys pick tiles (words first), Escape lets go of the chosen one.
 */
export function MatchBoard({ pairs, meanings, lang, onDone }: Props) {
  const [chosen, setChosen] = useState<Tile | null>(null);
  /** Words matched so far, as indexes into `pairs`. */
  const [found, setFound] = useState<number[]>([]);
  const [wrong, setWrong] = useState<Record<Side, number> | null>(null);
  const [misses, setMisses] = useState(0);

  const isFound = ({ side, at }: Tile) => (side === 'word' ? found.includes(at) : found.some((i) => pairs[i].meaning === meanings[at]));

  const pick = (tile: Tile) => {
    if (isFound(tile)) return;
    setWrong(null);
    if (!chosen || chosen.side === tile.side) {
      setChosen(chosen?.side === tile.side && chosen.at === tile.at ? null : tile);
      return;
    }
    const word = tile.side === 'word' ? tile.at : chosen.at;
    const meaning = tile.side === 'meaning' ? tile.at : chosen.at;
    setChosen(null);
    if (pairs[word].meaning !== meanings[meaning]) {
      playSfx('wrong');
      setMisses(misses + 1);
      setWrong({ word, meaning });
      return;
    }
    playSfx('correct');
    setFound([...found, word]);
    if (found.length + 1 === pairs.length) onDone(misses === 0);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') return setChosen(null);
      const n = Number(event.key);
      if (n >= 1 && n <= pairs.length) pick({ side: 'word', at: n - 1 });
      else if (n > pairs.length && n <= pairs.length * 2) pick({ side: 'meaning', at: n - pairs.length - 1 });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const column = (side: Side, labels: string[]) => (
    <div className="match__column" role="group" aria-label={side === 'word' ? t('Words') : t('Meanings')}>
      {labels.map((label, at) => {
        const done = isFound({ side, at });
        const isChosen = chosen?.side === side && chosen.at === at;
        return (
          <button
            key={label}
            type="button"
            className={`choice match__tile${done ? ' is-found' : isChosen ? ' is-chosen' : wrong?.[side] === at ? ' is-wrong' : ''}`}
            lang={side === 'word' ? lang : undefined}
            // Stays focusable, so finding a pair doesn't throw a keyboard user back to the top.
            aria-disabled={done}
            aria-pressed={isChosen}
            onClick={() => pick({ side, at })}
          >
            <kbd aria-hidden="true">{side === 'word' ? at + 1 : pairs.length + at + 1}</kbd>
            {label}
            {done && <span className="visually-hidden">{t('matched')}</span>}
          </button>
        );
      })}
    </div>
  );

  const allFound = found.length === pairs.length;
  return (
    <>
      <div className="match">
        {column('word', pairs.map((p) => p.text))}
        {column('meaning', meanings)}
      </div>
      {!allFound && (
        <p className="quiz__hint match__status" role="status">
          {wrong ? t('Not a pair. Try again.') : found.length ? t('{0} of {1} matched', found.length, pairs.length) : t('Pick a word, then its meaning.')}
        </p>
      )}
    </>
  );
}
