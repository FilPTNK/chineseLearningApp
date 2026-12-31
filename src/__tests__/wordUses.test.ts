import { describe, expect, it } from 'vitest';
import { CHINESE_COURSE } from '../data/chinese/source';
import { clashes } from '../lib/clashes';
import { lessonParts } from '../lib/lessonParts';

const units = CHINESE_COURSE.units.filter((u) => u.level === 'HSK 1');
const lessons = units.flatMap((u) => u.lessons);
const words = new Map(CHINESE_COURSE.items.map((i) => [i.text, i]));
/** Names, 您好 and short forms, which sentences use without teaching them. */
const FREE = new Set(['大明', '小林', '王', '王月', '越南', '美国', '北京', '您好']);

describe('questions that use a word', () => {
  it('cover every word of HSK 1', () => {
    for (const lesson of lessons.filter((l) => l.words.length)) {
      const own = new Set(lesson.words.map((w) => w.text));
      expect([lesson.slug, [...own].filter((w) => !lesson.uses?.some((u) => u.word === w))]).toEqual([lesson.slug, []]);
      expect(lesson.uses!.filter((u) => !own.has(u.word))).toEqual([]);
      // One of each kind per word at most, so a part never asks the same thing twice.
      const keys = lesson.uses!.map((u) => `${u.kind} ${u.word}`);
      expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
    }
  });

  it('only show words taught by the end of their unit, nearly all in the part that teaches the word', () => {
    const taught = new Set(FREE);
    const late: string[] = [];
    for (const unit of units) {
      const byUnit = new Set([...taught, ...unit.lessons.flatMap((l) => l.words.map((w) => w.text))]);
      for (const lesson of unit.lessons) {
        for (const use of lesson.uses ?? []) expect([use.word, use.needs.filter((w) => !byUnit.has(w))]).toEqual([use.word, []]);
        for (const part of lessonParts(lesson.words.length).filter((p) => p.kind === 'words')) {
          const fresh = lesson.words.slice(part.from, part.to).map((w) => w.text);
          fresh.forEach((w) => taught.add(w));
          late.push(...fresh.filter((w) => !lesson.uses!.some((u) => u.word === w && u.needs.every((n) => taught.has(n)))));
        }
      }
    }
    expect(late).toEqual(['好', '你好', '一', '国', '口', '年', '号', '星期日', '喝', '件', '下', '前', '后']);
  });

  it('have one right answer', () => {
    const alike: string[] = [];
    for (const lesson of lessons)
      for (const use of lesson.uses ?? []) {
        const options = [use.answer, ...use.wrong];
        const name = `${use.kind} ${use.word}: ${options.join(' | ')}`;
        expect([name, new Set(options).size === options.length, options.length >= 3 && options.length <= 4]).toEqual([name, true, true]);
        if (use.kind !== 'use') {
          // The word belongs to the exchange.
          expect([name, use.full.text.includes(use.word)]).toEqual([name, true]);
          continue;
        }
        expect(use.prompt.split('___')).toHaveLength(2);
        const same = use.wrong.filter((w) => words.has(w) && clashes(words.get(use.word)!, words.get(w)!, true));
        if (same.length) alike.push(`${name} (${same})`);
      }
    expect(alike).toEqual([]);
  });

  it('finish as different sentences', () => {
    const texts = lessons.flatMap((l) => (l.uses ?? []).filter((u) => u.kind === 'use').map((u) => u.full.text));
    expect(texts.filter((t, i) => texts.indexOf(t) !== i)).toEqual([]);
  });
});
