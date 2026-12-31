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
const DOUBLE = new Set('ㄲㄸㅃㅆㅉ');

/** Half the width of the pen, on the 1024 grid. A block with a consonant below, or a double one, is fuller and gets a finer pen. */
const penFor = (initial: string, final: string) => (final ? 26 : DOUBLE.has(initial) ? 28 : 31);
/** From the middle of one stroke to the middle of the next, on a 100 × 100 block, so that the gap between them is clear. */
const apart = (half: number) => (2 * half) / 10.24 + 3.5;

/** Where the consonants of a block go, and its vowel when that is a single shape. */
function places(initial: string, vowel: string, final: string): { initial: Box; vowel: Box; final: Box } {
  const under: Box = [26, 67, 76, 94];
  if (VERTICAL.has(vowel)) {
    // ㅐ, ㅔ, ㅒ and ㅖ have two long lines, so the consonant makes room. The arms of ㅓ and ㅕ point at it.
    const wide = 'ㅐㅒㅔㅖ'.includes(vowel);
    const arm = 'ㅓㅕ'.includes(vowel);
    const right: [number, number] = vowel === 'ㅣ' ? [78, 78] : wide ? [56, 90] : arm ? [60, 82] : [68, 92];
    const left: [number, number] = [DOUBLE.has(initial) ? 7 : 10, wide ? 44 : arm ? 47 : vowel === 'ㅣ' ? 58 : 52];
    return final
      ? { initial: [left[0], 11, left[1], 48], vowel: [right[0], 6, right[1], 55], final: under }
      : { initial: [left[0], 24, left[1], 76], vowel: [right[0], 8, right[1], 94], final: under };
  }
  if (!'ㅗㅛㅜㅠㅡ'.includes(vowel)) return { initial: under, vowel: under, final: under };
  const up = 'ㅗㅛ'.includes(vowel);
  const flat = vowel === 'ㅡ';
  // With something below it, the vowel moves up and gets flatter. ㅎ and ㅊ are taller than the others.
  if (final) {
    const tall = 'ㅎㅊ'.includes(initial);
    const top = tall ? 32 : 28;
    const line = flat ? top + 14 : up ? top + 21 : top + 11;
    return { initial: [30, tall ? 4 : 6, 70, top], vowel: [8, up ? top + 10 : line, 92, up || flat ? line : line + 13], final: [28, 69, 74, 95] };
  }
  return { initial: [26, 8, 74, 44], vowel: [8, flat ? 74 : up ? 56 : 58, 92, flat ? 74 : up ? 80 : 90], final: under };
}

/** ㅘ, ㅝ, ㅢ and the like: a flat vowel under the consonant and a tall one beside both. */
function fitCompound(initial: string, vowel: string, final: string): { initial: Box; vowel: Point[][] } {
  const up = 'ㅘㅙㅚ'.includes(vowel);
  const count = vowel === 'ㅢ' ? 1 : 2;
  const [top, bottom] = final ? [5, 56] : [8, 94];
  const tall = final && 'ㅎㅊ'.includes(initial);
  const box: Box = [final ? 14 : 13, tall ? 4 : final ? 6 : 10, 50, tall ? 31 : final ? 26 : up || vowel === 'ㅢ' ? 44 : 38];
  const under = box[3] + (final ? 10 : 12);
  const flat: [number, number] = vowel === 'ㅢ' ? [under + (final ? 6 : 14), 0] : up ? [under, under + (final ? 11 : 18)] : [under, under + (final ? 15 : 28)];
  const lines = fit(linesOf(vowel), [8, top, 92, bottom]);
  const low = fit(lines.slice(0, count), [8, flat[0], 92, count === 1 ? flat[0] : flat[1]]);
  return {
    initial: box,
    vowel: lines.map((line, i) =>
      line.map(([x, y]): Point => {
        if (i < count) return [x, low[i][line.findIndex((p) => p[0] === x && p[1] === y)][1]];
        // The arm in ㅝ and ㅞ reaches in below the flat line.
        return [x, 'ㅝㅞ'.includes(vowel) && i === count ? flat[0] + (final ? 10 : 16) : y];
      }),
    ),
  };
}

/** A letter in its box. ㅎ and the double letters are laid out part by part, so their gaps stay clear in a small box. */
function fitLetter(letter: string, box: Box, half: number): Point[][] {
  const [left, top, right, bottom] = box;
  const lines = linesOf(letter);
  const middle = (left + right) / 2;
  const space = apart(half);
  if (DOUBLE.has(letter)) {
    const one = lines.length / 2;
    return [...fit(lines.slice(0, one), [left, top, middle - space / 2, bottom]), ...fit(lines.slice(one), [middle + space / 2, top, right, bottom])];
  }
  if (letter !== 'ㅎ') return fit(lines, box);
  const bar = top + Math.max(5, (bottom - top) * 0.2);
  const wide = Math.min(right - left, (bottom - bar - space) * 1.5) / 2;
  return [[[middle, top], [middle, bar]], [[left, bar], [right, bar]], ...fit([lines[2]], [middle - wide, bar + space, middle + wide, bottom])];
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


const round = (n: number) => Math.round(n * 10) / 10;
const toPath = (points: Point[]) => `M ${points.map(([x, y]) => `${round(x)} ${round(y)}`).join(' L ')} Z`;

/** How far a point is from a stretch of line, and how far along it the nearest spot is, from 0 to 1. */
function nearest([x, y]: Point, [ax, ay]: Point, [bx, by]: Point): { gap: number; along: number } {
  const [dx, dy] = [bx - ax, by - ay];
  const along = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return { gap: Math.hypot(x - ax - along * dx, y - ay - along * dy), along };
}

/** True when the end of a stroke lies on the side of another one, as the arm of ㅏ does, and not at a corner. */
const joins = (end: Point, others: Point[][], half: number) =>
  others.some((line) =>
    line.slice(1).some((b, i) => {
      const { gap } = nearest(end, line[i], b);
      return gap < 5 && Math.min(Math.hypot(end[0] - line[0][0], end[1] - line[0][1]), Math.hypot(end[0] - line[line.length - 1][0], end[1] - line[line.length - 1][1])) > half;
    }),
  );

/**
 * The outline of a line drawn with a broad pen: down one side and back up the other, corners squared. An end that joins
 * the side of another stroke stops at its middle, so nothing shows on the far side. At a corner both reach past it.
 */
function outline(line: Point[], all: Point[][], half: number): string {
  const closed = Math.hypot(line[0][0] - line[line.length - 1][0], line[0][1] - line[line.length - 1][1]) < 1;
  const points = closed ? line.slice(0, -1) : line;
  const n = points.length;
  const others = all.filter((other) => other !== line);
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
      const straight = Math.max(Math.abs(after[0]), Math.abs(after[1])) > 0.99;
      const reach = closed || (i > 0 && i < n - 1) || joins(p, others, half) ? 0 : straight ? half : half * 0.4;
      const end = i === 0 ? -reach : reach;
      return [p[0] + (sign * half * normal[0]) / square + end * after[0], p[1] + (sign * half * normal[1]) / square + end * after[1]];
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
  const half = block ? penFor(block.initial, block.final) : 31;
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
    const at = places(block.initial, block.medial, block.final);
    const compound = 'ㅘㅙㅚㅝㅞㅟㅢ'.includes(block.medial) ? fitCompound(block.initial, block.medial, block.final) : undefined;
    add(block.initial, 'initial', fitLetter(block.initial, compound?.initial ?? at.initial, half));
    add(block.medial, 'vowel', compound?.vowel ?? fit(linesOf(block.medial), at.vowel));
    if (PAIRS[block.final]) {
      const [left, top, right, bottom] = at.final;
      const [a, b] = PAIRS[block.final];
      add(block.final, 'final', [...fitLetter(a, [left - 10, top, left + 18, bottom], half), ...fitLetter(b, [right - 18, top, right + 10, bottom], half)]);
    } else if (block.final) add(block.final, 'final', fitLetter(block.final, at.final, half));
  }
  const placed = lines.map((line) => line.map(toGrid));
  return { data: { strokes: placed.map((line) => outline(line, placed, half)), medians: placed.map(dense) }, parts };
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
