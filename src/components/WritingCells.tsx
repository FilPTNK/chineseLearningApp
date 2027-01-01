import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import { t } from '../lib/i18n';
import type { WritingCell } from '../lib/writing';
import { CharacterCanvas, type CanvasMode } from './CharacterCanvas';

export interface WritingCellsHandle {
  /** Plays the strokes of the character being written, then lets the learner go on. */
  show: () => void;
}

interface Props {
  cells: WritingCell[];
  /** Misses on a stroke before it is shown. Tracing shows it after the first. */
  hintAfterMisses: number;
  /** The boxes are one character with less and less help, so each is named after its help. */
  steps?: boolean;
  /** Shows the finished characters, with nothing left to write. */
  finished?: boolean;
  /** Called once the last box is written, with the mistakes of all of them. */
  onDone: (mistakes: number) => void;
  ref?: Ref<WritingCellsHandle>;
}

const GAP = 12;
const SMALL = 64;
/** How long a finished character stays in the large box. */
const HOLD_MS = 450;
const nextOpen = (cells: WritingCell[], from: number) => {
  const at = cells.findIndex((c, i) => i >= from && c.mode !== 'given');
  return at < 0 ? cells.length : at;
};
const stepName = ({ mode, start }: WritingCell) => (mode === 'trace' ? t('Trace') : start > 0 ? t('First stroke') : t('On your own'));

/** One large box to write in, always the same size and place, with every box of the word or character small below it. */
export function WritingCells({ cells, hintAfterMisses, steps = false, finished = false, onDone, ref }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(300);
  const [at, setAt] = useState(() => nextOpen(cells, 0));
  const [showing, setShowing] = useState(false);
  /** The character in the large box is complete. */
  const [written, setWritten] = useState(false);
  const mistakes = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;

  // Only a new width matters: Safari changes the height while scrolling, and resizing restarts a character.
  useLayoutEffect(() => {
    const measure = () => box.current?.clientWidth && setWidth(box.current.clientWidth);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useImperativeHandle(ref, () => ({ show: () => !written && setShowing(true) }));

  // The learner sees the whole character for a moment before the next box takes its place.
  useEffect(() => {
    if (!written || finished) return;
    const timer = setTimeout(() => {
      const next = nextOpen(cells, at + 1);
      if (next >= cells.length) return done.current(mistakes.current);
      setWritten(false);
      setAt(next);
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [written, finished, cells, at]);

  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const large = Math.min(coarse ? 300 : 260, width);
  const fit = (size: number) => Math.min(size, Math.floor((width - (cells.length - 1) * GAP) / cells.length));

  if (finished) {
    return (
      <div className="writing-cells" ref={box}>
        <div className="writing-cells__word" style={{ gap: GAP }}>
          {cells.map((cell, i) => (
            <CharacterCanvas key={i} char={cell.char} mode="static" size={fit(120)} />
          ))}
        </div>
      </div>
    );
  }

  const cell = cells[at];
  const isDone = (i: number) => i < at || (i === at && written);
  const smallMode = (c: WritingCell, i: number): CanvasMode => (isDone(i) || c.mode === 'given' ? 'static' : c.mode === 'trace' ? 'outline' : 'blank');

  return (
    <div className="writing-cells" ref={box}>
      {cell && (
        <CharacterCanvas
          key={at}
          char={cell.char}
          mode={showing ? 'animate' : (cell.mode as CanvasMode)}
          startStroke={cell.start}
          size={large}
          hintAfterMisses={hintAfterMisses}
          onQuizComplete={(missed) => {
            mistakes.current += missed;
            setWritten(true);
          }}
          onAnimationComplete={() => setShowing(false)}
        />
      )}
      {cells.length > 1 && (
        <ol className="writing-steps" style={{ gap: GAP }}>
          {cells.map((c, i) => {
            const mode = smallMode(c, i);
            return (
              <li key={i} className={i === at ? 'is-now' : undefined} aria-current={i === at ? 'step' : undefined}>
                {/* A box still to write must not read its answer aloud. */}
                <span aria-hidden={steps || mode !== 'static' || undefined}>
                  <CharacterCanvas char={c.char} mode={mode} size={fit(SMALL)} />
                </span>
                {steps ? (
                  <>
                    {stepName(c)}
                    {isDone(i) && <span className="visually-hidden">{t(', done')}</span>}
                  </>
                ) : (
                  mode !== 'static' && <span className="visually-hidden">{t('To write')}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
