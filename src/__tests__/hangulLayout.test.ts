import { describe, expect, it } from 'vitest';
import { COURSE_UNITS } from '../lib/koreanCourse';
import { hangulData, hangulParts } from '../lib/hangulStrokes';
import { split } from '../lib/koreanGrammar';

type Point = number[];
const gapTo = (p: Point, a: Point, b: Point) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
};
const lineGap = (a: Point[], b: Point[]) => {
  let gap = Infinity;
  for (const [from, to] of [[a, b], [b, a]]) for (const p of from) for (let k = 1; k < to.length; k++) gap = Math.min(gap, gapTo(p, to[k - 1], to[k]));
  return gap;
};

describe('the layout of a syllable', () => {
  it('leaves a clear gap between its letters, never a hairline and never an overlap', () => {
    const syllables = new Set(COURSE_UNITS.flatMap((u) => u.lessons.flatMap((l) => [...l.words, ...l.examples].flatMap((w) => [...w.text]))).filter((c) => split(c)));
    expect(syllables.size).toBeGreaterThan(400);
    const tight: string[] = [];
    for (const char of syllables) {
      const { medians } = hangulData(char);
      const parts = hangulParts(char);
      const { initial, final } = split(char)!;
      const pen = final ? 52 : 'ㄲㄸㅃㅆㅉ'.includes(initial) ? 56 : 62;
      parts.forEach((a, i) => parts.slice(i + 1).forEach((b) => {
        const gap = Math.min(...a.strokes.flatMap((x) => b.strokes.map((y) => lineGap(medians[x], medians[y]))));
        if (gap < pen + 22) tight.push(`${char} ${a.letter}${b.letter}`);
      }));
    }
    expect(tight).toEqual([]);
  });

  it('starts the second slant of ㅅ on the first one', () => {
    for (const letter of 'ㅅㅈㅊ') {
      const lines = hangulData(letter).medians;
      const [stem, branch] = lines.slice(-2);
      expect(Math.min(...stem.slice(1).map((b, i) => gapTo(branch[0], stem[i], b)))).toBeLessThan(5);
    }
  });
});
