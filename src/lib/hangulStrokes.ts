import type { CharacterJson } from 'hanzi-writer';
import { JAMO } from './jamo';
import { split } from './koreanGrammar';

/**
 * Stroke data for Hangul in the format Hanzi Writer reads, worked out from the letters in jamo.ts: each letter of a
 * block is fitted into its place, and every line gets an outline around it. So writing, tracing and stroke animations
 * work for Korean as they do for Chinese, with nothing to download.
 */

type Point = [number, number];
/** Left, top, right, bottom on a 100 × 100 block. */
type Box = [number, number, number, number];

export const isHangul = (char: string) => /^[ㄱ-ㅣ가-힣]$/.test(char);

export interface HangulPart {
  letter: string;
  role: 'initial' | 'vowel' | 'final';
  /** Indexes of its strokes in the block. */
  strokes: number[];
}

/** Final pairs are two consonants side by side. ㄲ and ㅆ are letters of their own. */
const PAIRS: Record<string, string> = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };

/** Points along a path of jamo.ts: straight lines, or one full circle drawn anticlockwise from the top. */
function pointsOf(path: string): Point[] {
  const numbers = path.match(/-?[\d.]+/g)!.map(Number);
  if (!path.includes('A')) {
    const corners: Point[] = [];
    for (let i = 0; i < numbers.length; i += 2) corners.push([numbers[i], numbers[i + 1]]);
    return corners;
  }
  const [x, top, r] = numbers;
  return Array.from({ length: 33 }, (_, i): Point => {
    const turn = (i / 32) * 2 * Math.PI;
    return [x - r * Math.sin(turn), top + r - r * Math.cos(turn)];
  });
}

const VERTICAL = new Set('ㅏㅑㅓㅕㅐㅒㅔㅖㅣ');
const HORIZONTAL: Record<string, [top: number, bottom: number]> = { ㅗ: [54, 80], ㅛ: [54, 80], ㅜ: [62, 92], ㅠ: [62, 92], ㅡ: [74, 74] };

/** Where each letter of a block goes. */
function places(vowel: string, final: string): { initial: Box; vowel: Box; final: Box } {
  const under: Box = [26, 66, 76, 93];
  if (VERTICAL.has(vowel)) {
    // ㅐ, ㅔ, ㅒ and ㅖ have two long lines, so the consonant makes room.
    const wide = 'ㅐㅒㅔㅖ'.includes(vowel);
    const right: [number, number] = vowel === 'ㅣ' ? [78, 78] : wide ? [54, 90] : 'ㅏㅑ'.includes(vowel) ? [68, 92] : [58, 80];
    const left: [number, number] = [10, wide ? 44 : vowel === 'ㅣ' ? 58 : 50];
    return final
      ? { initial: [left[0] + 2, 12, left[1], 48], vowel: [right[0], 6, right[1], 58], final: under }
      : { initial: [left[0], 24, left[1], 76], vowel: [right[0], 8, right[1], 94], final: under };
  }
  if (HORIZONTAL[vowel]) {
    const [top, bottom] = HORIZONTAL[vowel];
    // With something below it, the vowel moves up and gets flatter.
    return final
      ? { initial: [30, 6, 70, 30], vowel: [8, 38 + (top - 54) * 0.4, 92, 38 + (bottom - 54) * 0.55], final: [28, 68, 74, 94] }
      : { initial: [26, 8, 74, 44], vowel: [8, top, 92, bottom], final: under };
  }
  // The line of ㅜ in ㅝ, ㅞ and ㅟ runs higher than the one of ㅗ in ㅘ, ㅙ and ㅚ.
  if ('ㅝㅞㅟ'.includes(vowel)) return final ? { initial: [16, 4, 46, 19], vowel: [8, 4, 92, 62], final: under } : { initial: [14, 8, 50, 32], vowel: [8, 8, 92, 94], final: under };
  return final ? { initial: [16, 6, 48, 27], vowel: [8, 6, 92, 59], final: under } : { initial: [14, 10, 50, 42], vowel: [8, 8, 92, 94], final: under };
}

/** Moves lines into a box, stretching them to fill it. A line without width stays one, in the middle. */
function fit(lines: Point[][], [left, top, right, bottom]: Box): Point[][] {
  const xs = lines.flat().map((p) => p[0]);
  const ys = lines.flat().map((p) => p[1]);
  const along = (values: number[], from: number, to: number) => {
    const [min, max] = [Math.min(...values), Math.max(...values)];
    return (v: number) => (max - min < 1 ? (from + to) / 2 : from + ((v - min) / (max - min)) * (to - from));
  };
  const x = along(xs, left, right);
  const y = along(ys, top, bottom);
  return lines.map((line) => line.map(([a, b]): Point => [x(a), y(b)]));
}

const HALF = 31;
const round = (n: number) => Math.round(n * 10) / 10;
const toPath = (points: Point[]) => `M ${points.map(([x, y]) => `${round(x)} ${round(y)}`).join(' L ')} Z`;

/** The outline of a line drawn with a broad pen: down one side and back up the other, corners squared. */
function outline(line: Point[]): string {
  const closed = Math.hypot(line[0][0] - line[line.length - 1][0], line[0][1] - line[line.length - 1][1]) < 1;
  const points = closed ? line.slice(0, -1) : line;
  const n = points.length;
  const way = (a: Point, b: Point): Point => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  };
  const side = (sign: number) =>
    points.map((p, i): Point => {
      const before = closed || i > 0 ? way(points[(i - 1 + n) % n], p) : way(p, points[i + 1]);
      const after = closed || i < n - 1 ? way(p, points[(i + 1) % n]) : before;
      const normal: Point = [-(before[1] + after[1]) / 2, (before[0] + after[0]) / 2];
      const square = normal[0] ** 2 + normal[1] ** 2 || 1;
      // Ends reach a little past the last point, so strokes that meet leave no notch.
      const end = closed ? 0 : i === 0 ? -HALF * 0.8 : i === n - 1 ? HALF * 0.8 : 0;
      return [p[0] + (sign * HALF * normal[0]) / square + end * after[0], p[1] + (sign * HALF * normal[1]) / square + end * after[1]];
    });
  const back = side(-1).reverse();
  return closed ? `${toPath(side(1))} ${toPath(back)}` : toPath([...side(1), ...back]);
}

/** From a 100 × 100 block, y down, to Hanzi Writer's 1024 grid, y up from the bottom left. */
const toGrid = ([x, y]: Point): Point => [x * 10.24, 900 - y * 10.24];

/** Points no further apart than this, so a drawn stroke can be compared with it closely. */
const STEP = 60;
function dense(line: Point[]): Point[] {
  return line.flatMap((p, i) => {
    const next = line[i + 1];
    if (!next) return [p];
    const steps = Math.max(1, Math.round(Math.hypot(next[0] - p[0], next[1] - p[1]) / STEP));
    return Array.from({ length: steps }, (_, k): Point => [p[0] + ((next[0] - p[0]) * k) / steps, p[1] + ((next[1] - p[1]) * k) / steps]);
  });
}

const linesOf = (letter: string) => JAMO[letter].strokes.map(pointsOf);

function build(char: string): { data: CharacterJson; parts: HangulPart[] } {
  const block = split(char);
  const lines: Point[][] = [];
  const parts: HangulPart[] = [];
  const add = (letter: string, role: HangulPart['role'], placed: Point[][]) => {
    parts.push({ letter, role, strokes: placed.map((_, i) => lines.length + i) });
    lines.push(...placed);
  };
  if (!block) {
    // A lone letter keeps the shape it has on its card. A final pair has no card.
    if (JAMO[char]) add(char, 'initial', linesOf(char));
  } else {
    const at = places(block.medial, block.final);
    // ㅇ and ㅎ stay round, or nearly.
    add(block.initial, 'initial', fit(linesOf(block.initial), at.initial));
    add(block.medial, 'vowel', fit(linesOf(block.medial), at.vowel));
    if (PAIRS[block.final]) {
      const [left, top, right, bottom] = at.final;
      const [a, b] = PAIRS[block.final];
      add(block.final, 'final', [...fit(linesOf(a), [left - 10, top, left + 18, bottom]), ...fit(linesOf(b), [right - 18, top, right + 10, bottom])]);
    } else if (block.final) add(block.final, 'final', fit(linesOf(block.final), at.final));
  }
  const placed = lines.map((line) => line.map(toGrid));
  return { data: { strokes: placed.map(outline), medians: placed.map(dense) }, parts };
}

const cache = new Map<string, ReturnType<typeof build>>();
function built(char: string) {
  let made = cache.get(char);
  if (!made) cache.set(char, (made = build(char)));
  return made;
}

export const hangulData = (char: string): CharacterJson => built(char).data;
/** The letters of a block and the strokes that draw each. */
export const hangulParts = (char: string): HangulPart[] => built(char).parts;

const INITIAL: Record<string, string> = { ㄱ: 'g', ㄲ: 'kk', ㄴ: 'n', ㄷ: 'd', ㄸ: 'tt', ㄹ: 'r', ㅁ: 'm', ㅂ: 'b', ㅃ: 'pp', ㅅ: 's', ㅆ: 'ss', ㅇ: '', ㅈ: 'j', ㅉ: 'jj', ㅊ: 'ch', ㅋ: 'k', ㅌ: 't', ㅍ: 'p', ㅎ: 'h' };
const VOWEL: Record<string, string> = { ㅏ: 'a', ㅐ: 'ae', ㅑ: 'ya', ㅒ: 'yae', ㅓ: 'eo', ㅔ: 'e', ㅕ: 'yeo', ㅖ: 'ye', ㅗ: 'o', ㅘ: 'wa', ㅙ: 'wae', ㅚ: 'oe', ㅛ: 'yo', ㅜ: 'u', ㅝ: 'wo', ㅞ: 'we', ㅟ: 'wi', ㅠ: 'yu', ㅡ: 'eu', ㅢ: 'ui', ㅣ: 'i' };
/** Every final consonant is said as one of seven sounds. */
const FINAL: [letters: string, sound: string][] = [['ㄱㄲㅋㄳㄺ', 'k'], ['ㄴㄵㄶ', 'n'], ['ㄷㅅㅆㅈㅊㅌㅎ', 't'], ['ㄹㄼㄽㄾㅀ', 'l'], ['ㅁㄻ', 'm'], ['ㅂㅍㅄㄿ', 'p'], ['ㅇ', 'ng']];

/** How a letter sounds in its place, or '' for the silent ㅇ at the start of a block. */
export const letterSound = ({ letter, role }: Pick<HangulPart, 'letter' | 'role'>): string =>
  role === 'initial' ? INITIAL[letter] : role === 'vowel' ? VOWEL[letter] : FINAL.find(([letters]) => letters.includes(letter))![1];

/** How a block sounds on its own, before the ones around it change it. */
export const blockSound = (char: string) => hangulParts(char).map(letterSound).join('');
