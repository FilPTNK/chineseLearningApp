import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react';
import type { WritingCell } from '../lib/writing';
import { CharacterCanvas, type CanvasMode } from './CharacterCanvas';

export interface WritingCellsHandle {
  /** Plays the strokes of the character being written, then lets the learner go on. */
  show: () => void;
  /** Empties every box. */
  restart: () => void;
}

interface Props {
  cells: WritingCell[];
  /** Misses on a stroke before it is shown. Tracing shows it after the first. */
  hintAfterMisses: number;
  /** Shows the finished characters, with nothing left to write. */
  finished?: boolean;
  /** Called once the last box is written, with the mistakes of all of them. */
  onDone: (mistakes: number) => void;
  ref?: Ref<WritingCellsHandle>;
}

const GAP = 6;
const nextOpen = (cells: WritingCell[], from: number) => {
  const at = cells.findIndex((c, i) => i >= from && c.mode !== 'given');
  return at < 0 ? cells.length : at;
};

/** A row of boxes written one after another. The one being written is large, so a finger has room on a phone. */
export function WritingCells({ cells, hintAfterMisses, finished = false, onDone, ref }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(300);
  const [at, setAt] = useState(() => nextOpen(cells, 0));
  const [run, setRun] = useState(0);
  const [showing, setShowing] = useState(false);
  const mistakes = useRef(0);

  // Only a new width matters: Safari changes the height while scrolling, and resizing restarts a character.
  useLayoutEffect(() => {
    const measure = () => row.current?.clientWidth && setWidth(row.current.clientWidth);
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useImperativeHandle(ref, () => ({
    show: () => setShowing(true),
    restart: () => {
      mistakes.current = 0;
      setShowing(false);
      setAt(nextOpen(cells, 0));
      setRun((r) => r + 1);
    },
  }));

  const small = width < 480 ? 36 : 84;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const large = Math.max(140, Math.min(coarse ? 300 : 240, width - (cells.length - 1) * (small + GAP)));
  const resting = Math.min(110, Math.floor((width - (cells.length - 1) * GAP) / cells.length));

  const modeOf = (cell: WritingCell, i: number): CanvasMode => {
    if (finished || i < at || cell.mode === 'given') return 'static';
    if (i > at) return cell.mode === 'trace' ? 'outline' : 'blank';
    return showing ? 'animate' : cell.mode;
  };

  const complete = (missed: number) => {
    mistakes.current += missed;
    const next = nextOpen(cells, at + 1);
    setAt(next);
    if (next >= cells.length) onDone(mistakes.current);
  };

  return (
    <div className="writing-cells" ref={row} style={{ gap: GAP }}>
      {cells.map((cell, i) => (
        <CharacterCanvas
          key={`${run}-${i}`}
          char={cell.char}
          mode={modeOf(cell, i)}
          startStroke={cell.start}
          size={finished ? resting : i === at ? large : small}
          hintAfterMisses={hintAfterMisses}
          onQuizComplete={complete}
          onAnimationComplete={() => setShowing(false)}
        />
      ))}
    </div>
  );
}
