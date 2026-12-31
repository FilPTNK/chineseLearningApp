import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { CHINESE_COURSE, COURSE_CHARACTERS } from '../data/chinese/source';
import { ANCIENT } from '../lib/ancientCharacters';
import { PICTURES } from '../lib/radicalPictures';
import { blend, buildRadical, BUILT, RADICAL_LIST, radicalScenes, radicalsOf, resample } from '../lib/radicalScenes';

const require = createRequire(import.meta.url);
const strokes = (char: string) => (JSON.parse(readFileSync(require.resolve(`hanzi-writer-data/${char}.json`), 'utf8')) as { strokes: string[] }).strokes.length;

describe('radicals taught with a picture', () => {
  it.each(RADICAL_LIST.map((r) => [`${r.glyph} ${r.pinyin}`, r] as const))('%s has a drawing, strokes and examples', (_, entry) => {
    // buildRadical throws when an example does not have the radical.
    const radical = buildRadical(entry, COURSE_CHARACTERS);
    expect(PICTURES[entry.id]).toBeTruthy();
    expect(strokes(entry.glyph)).toBeGreaterThan(0);
    for (const e of radical.examples) expect(e.pinyin && e.meaning).toBeTruthy();
  });

  it('only shows another form for radicals that change shape', () => {
    const scenes = (id: string) => radicalScenes(buildRadical(RADICAL_LIST.find((r) => r.id === id)!, COURSE_CHARACTERS));
    expect(scenes('人')).toEqual(['picture', 'write', 'side', 'examples']);
    expect(scenes('木')).toEqual(['picture', 'write', 'examples']);
  });

  it('shows the old character between the picture and the modern one for animals', () => {
    for (const id of ['豕', '牛', '鸟', '虫']) expect(radicalScenes({ id })).toEqual(['picture', 'ancient', 'write', 'examples']);
    const ids = RADICAL_LIST.map((r) => r.id);
    for (const id of Object.keys(ANCIENT)) expect(ids).toContain(id);
  });

  it('explains 走 and 阝 by their parts instead of one picture', () => {
    expect(radicalScenes({ id: 'yì' })).toEqual(['write', 'part0', 'part1', 'join', 'short', 'examples', 'twin']);
    expect(radicalScenes({ id: '走' })).toEqual(['write', 'part0', 'part1', 'join', 'examples']);
    const order = CHINESE_COURSE.lessons.flatMap((l) => (l.radicals ?? []).map((r) => r.radical.id));
    for (const [id, { needs, parts, from, examples = [], twin }] of Object.entries(BUILT)) {
      for (const need of needs) {
        expect(order).toContain(need);
        expect(order.indexOf(need)).toBeLessThan(order.indexOf(id));
      }
      for (const part of parts) expect(PICTURES[part.picture]).toBeTruthy();
      expect(parts.flatMap((p) => p.strokes).sort((a, b) => a - b)).toEqual(Array.from({ length: strokes(from ?? id) }, (_, i) => i));
      // The marked strokes are the radical: the last two on the right, the first two on the left.
      for (const e of examples) expect(e.strokes).toEqual([strokes(e.char) - 2, strokes(e.char) - 1]);
      if (twin) expect(twin.pair.map((e) => [e.char, e.strokes])).toEqual([['都', [8, 9]], ['院', [0, 1]]]);
    }
  });

  it('teaches each one once in HSK 1, before the first word that has it', () => {
    const found = CHINESE_COURSE.units.filter((u) => u.level === 'HSK 1').flatMap((u) => u.lessons.flatMap((l) => (l.radicals ?? []).map((r) => ({ id: r.radical.id, slug: l.slug, word: l.words[r.before].text }))));
    expect(found.map((f) => f.id).sort()).toEqual(RADICAL_LIST.map((r) => r.id).sort());
    expect(found.slice(0, 3)).toEqual([
      { id: '女', slug: 'tones', word: '好' },
      { id: '子', slug: 'tones', word: '好' },
      { id: '人', slug: 'tones', word: '你好' },
    ]);
  });

  it('tells radicals that look the same apart', () => {
    const ids = (char: string) => radicalsOf(char, COURSE_CHARACTERS[char]).map((r) => r.id);
    expect(ids('脸')).toEqual(['ròu']);
    expect(ids('明')).toEqual(['日', 'yuè']);
    expect(ids('都')).toEqual(['yì']);
    expect(ids('院')).toEqual(['fù']);
    expect(ids('月')).toEqual(['yuè']);
  });

  it('blends two lines point by point', () => {
    const line = resample([[0, 0], [10, 0], [10, 10]], 5);
    expect(line).toEqual([[0, 0], [5, 0], [10, 0], [10, 5], [10, 10]]);
    expect(blend([[0, 0]], [[10, 20]], 0.5)).toEqual([[5, 10]]);
  });
});
