import type { CourseUnit } from './course';
import { hangulData, hangulParts, isHangul } from './hangulStrokes';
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
/** With a single stroke, drawing the first one for the learner would leave nothing to write. */
const isOneStroke = (char: string) => (isHangul(char) ? hangulData(char).strokes.length === 1 : char === '一');
/** The characters of a word. Some Korean words have a space. */
const charsOf = (word: string) => [...word].filter((c) => c !== ' ');

/** Boxes for a new word, a row for each character: traced, then with its first stroke given, then alone. One met before is only written alone. */
export function practiceRows(word: string, known: ReadonlySet<string>): WritingCell[][] {
  return [...new Set(charsOf(word))].map((char) =>
    known.has(char)
      ? [blank(char)]
      : [{ char, mode: 'trace', start: 0 }, ...(isOneStroke(char) ? [] : [{ ...blank(char), start: 1 }]), blank(char)],
  );
}

/** Where the last part of a character starts, when everything before it can be shown and only that part left out. */
export function lastPartStart(char: string): number | null {
  const parts = isHangul(char) ? hangulParts(char) : charNote(char)?.parts;
  if (!parts || parts.length < 2) return null;
  const start = Math.min(...parts[parts.length - 1].strokes);
  return start > 0 && parts.slice(0, -1).every((p) => Math.max(...p.strokes) < start) ? start : null;
}

export const wholeWord = (word: string): WritingCell[] => charsOf(word).map(blank);

/** A word with the last part of one character missing, or null when no character of it can be split that way. */
export function missingPart(word: string): WritingCell[] | null {
  const chars = charsOf(word);
  const at = chars.map((c) => lastPartStart(c) !== null).lastIndexOf(true);
  if (at < 0) return null;
  return chars.map((char, i) => (i === at ? { char, mode: 'quiz', start: lastPartStart(char)! } : { char, mode: 'given', start: 0 }));
}
