import type { CourseUnit } from './course';
import { charNote } from './wordScenes';

/** Units whose lessons also practise writing: a page of boxes after the new words, and questions answered by hand. */
const WRITING_UNITS = new Set([1]);
export const practisesWriting = (unit: Pick<CourseUnit, 'number'>) => WRITING_UNITS.has(unit.number ?? 0);

/** One box to write a character in. */
export interface WritingCell {
  char: string;
  /** Trace over a faint copy, write in an empty box, or already there. */
  mode: 'trace' | 'quiz' | 'given';
  /** How many strokes are already drawn. */
  start: number;
}

const blank = (char: string): WritingCell => ({ char, mode: 'quiz', start: 0 });
/** The only character of the course with one stroke: drawing the first for the learner would leave nothing to write. */
const ONE_STROKE = '一';

/** Boxes for a new word, a row for each character: traced, then with its first stroke given, then alone. One met before is only written alone. */
export function practiceRows(word: string, known: ReadonlySet<string>): WritingCell[][] {
  return [...new Set(word)].map((char) =>
    known.has(char)
      ? [blank(char)]
      : [{ char, mode: 'trace', start: 0 }, ...(char === ONE_STROKE ? [] : [{ ...blank(char), start: 1 }]), blank(char)],
  );
}

/** Where the last part of a character starts, when everything before it can be shown and only that part left out. */
export function lastPartStart(char: string): number | null {
  const parts = charNote(char)?.parts;
  if (!parts || parts.length < 2) return null;
  const start = Math.min(...parts[parts.length - 1].strokes);
  return start > 0 && parts.slice(0, -1).every((p) => Math.max(...p.strokes) < start) ? start : null;
}

export const wholeWord = (word: string): WritingCell[] => [...word].map(blank);

/** A word with the last part of one character missing, or null when no character of it can be split that way. */
export function missingPart(word: string): WritingCell[] | null {
  const chars = [...word];
  const at = chars.map((c) => lastPartStart(c) !== null).lastIndexOf(true);
  if (at < 0) return null;
  return chars.map((char, i) => (i === at ? { char, mode: 'quiz', start: lastPartStart(char)! } : { char, mode: 'given', start: 0 }));
}
