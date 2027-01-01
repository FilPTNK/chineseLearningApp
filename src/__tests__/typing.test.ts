import { describe, expect, it } from 'vitest';
import { imeFile } from '../data/chinese/ime';
import { CHINESE_COURSE } from '../data/chinese/source';
import { buildCourseReview, isTyped } from '../lib/courseQuiz';
import { createIme, leftOver } from '../lib/pinyinIme';
import { fits, plain, swapped } from '../lib/typing';

function seededRandom(seed: number) {
  let x = seed * 7919;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

const units = CHINESE_COURSE.units.filter((u) => u.level === 'HSK 1');
const lessons = units.flatMap((u) => u.lessons);
const file = imeFile();
const ime = createIme(file);
const first = (typed: string) => ime.candidates(typed)[0]?.text;
const bare = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '');
const typed = (roman: string) => roman.toLowerCase().normalize('NFD').replace(/u\u0308[\u0300-\u036f]?/g, 'v').replace(/[^a-z]/g, '');

describe('sentences to type', () => {
  it('are there for every lesson, and accept their own answer', () => {
    expect(lessons.filter((l) => !l.typing?.length).map((l) => l.slug)).toEqual([]);
    expect(lessons.flatMap((l) => l.typing!).filter((t) => !fits(t.full.text, t.accept)).map((t) => t.full.text)).toEqual([]);
  });

  it('only use words taught by the end of their unit', () => {
    const taught = new Set(['大明', '小林', '越南', '北京']);
    for (const unit of units) {
      unit.lessons.forEach((l) => l.words.forEach((w) => taught.add(w.text)));
      for (const l of unit.lessons) for (const t of l.typing!) expect([l.slug, t.full.text, t.needs.filter((w) => !taught.has(w))]).toEqual([l.slug, t.full.text, []]);
    }
  });

  const task = (text: string) => lessons.flatMap((l) => l.typing!).sort((a, b) => Number(b.kind === 'free') - Number(a.kind === 'free')).find((t) => t.full.text === text || t.prompt === text)!;
  it('accept other right answers and no wrong ones', () => {
    const yes: [string, string[]][] = [
      ['我想买一个杯子。', ['我要买个杯子', '我 想 买 一个 杯子.']],
      ['我早上六点起床。', ['早上我6点起床。']],
      ['她不是医生。', ['他不是医生']],
      ['你妈妈在哪儿？', ['你妈妈在哪里？', '您的妈妈在哪儿']],
      ['你今年多大？', ['我25岁', '二十岁', '我今年三十一岁了']],
      ['你叫什么名字？', ['我叫阮文安', '我是大明']],
      ['你喜欢喝什么？', ['我喜欢喝牛奶和水', '我很喜欢茶']],
      ['你有哥哥吗？', ['有', '我有一个哥哥', '没有']],
      ['你会做饭吗？', ['会', '我不会', '不会，我不会做饭']],
      ['现在几点？', ['现在两点半', '8点', '下午三点二十分']],
    ];
    const no: [string, string[]][] = [
      ['我想买一个杯子。', ['我想买一杯子', '我想卖一个杯子', '我想买一个被子', '我买想一个杯子']],
      ['她有两个儿子。', ['她有二个儿子', '她两个儿子']],
      ['你喜欢喝什么？', ['我喜欢和茶', '你喜欢喝什么', '']],
      ['你今年多大？', ['我是学生']],
    ];
    for (const [name, answers] of yes) for (const a of answers) expect([a, fits(a, task(name).accept)]).toEqual([a, true]);
    for (const [name, answers] of no) for (const a of answers) expect([a, fits(a, task(name).accept)]).toEqual([a, false]);
    expect(fits('15', task('十五').accept)).toBe(false);
  });

  it('point at the wrong character', () => {
    expect(swapped('我喝睡', '我喝水。')).toEqual([['睡', '水']]);
    expect(swapped('我喝', '我喝水。')).toEqual([]);
    expect(plain('她 15 岁！')).toBe('他十五岁');
  });
});

describe('the pinyin keyboard', () => {
  it('turns whole sentences into characters', () => {
    expect(first('nihao')).toBe('你好');
    expect(first('woxiangmaiyigebeizi')).toBe('我想买一个杯子');
    expect(first('woxiangm')).toMatch(/^我想./);
    expect(first("xi'an")).toBe('西安');
    expect(first('nver')).toBe('女儿');
    expect(ime.candidates('xyz').every((c) => c.length < 3)).toBe(true);
    expect(ime.candidates('')).toEqual([]);
  });

  it('offers other words, and shorter beginnings that leave the rest', () => {
    const texts = ime.candidates('shui').map((c) => c.text);
    expect(texts).toEqual(expect.arrayContaining(['水', '睡', '谁']));
    expect(ime.candidates('nh').map((c) => c.text)).toContain('你好');
    expect(ime.candidates('woxiang')).toContainEqual({ text: '我', length: 2 });
    expect(leftOver('woxiang', 2)).toBe('xiang');
    expect(leftOver("xi'an", 2)).toBe('an');
  });

  it('can write every answer, nearly always as its first candidate', () => {
    const tasks = lessons.flatMap((l) => l.typing!);
    const missed = tasks.filter((t) => plain(first(typed(t.full.roman!)) ?? '') !== plain(t.full.text));
    expect(missed.map((t) => `${bare(t.full.text)} ${first(typed(t.full.roman!))}`)).toEqual(['哪个是你的 那个是你的']);
    const words = lessons.flatMap((l) => l.words).filter((w) => !ime.candidates(typed(w.roman)).some((c) => c.text === w.text));
    expect(words.map((w) => w.text)).toEqual([]);
  });

  it('gets most sentences of HSK 1 right', () => {
    const all = lessons.flatMap((l) => [...l.examples, ...l.dialogue]);
    const wrong = all.filter((s) => plain(first(typed(s.roman!)) ?? '') !== plain(s.text));
    expect(wrong.length / all.length).toBeLessThan(0.1);
  });
});

describe('a review of HSK 1', () => {
  const ids = lessons.slice(5, 15).flatMap((l) => l.words.map((w) => `zh:${w.text}`));
  const review = (learned: ((id: string) => boolean) | undefined, seed: number, list = ids) => buildCourseReview(CHINESE_COURSE, list, { listen: false, random: seededRandom(seed), learned });

  it('asks about half the words in a sentence, and ends with something to type', () => {
    const quizzes = Array.from({ length: 10 }, (_, i) => review(() => true, i + 1));
    const words = quizzes.flat().filter((q) => !isTyped(q));
    const used = words.filter((q) => ['use', 'reply', 'situation'].includes(q.kind));
    expect(used.length / words.length).toBeGreaterThan(0.4);
    expect(used.length / words.length).toBeLessThan(0.6);
    for (const quiz of quizzes) expect(quiz.slice(-2).map((q) => q.kind)).toEqual(['type', 'free']);
    expect(review(() => true, 1, ids.slice(0, 2)).some(isTyped)).toBe(false);
  });

  it('shows no word that was not learned', () => {
    const mine = new Set(ids);
    for (let seed = 1; seed < 10; seed++)
      for (const q of review((id) => mine.has(id), seed).filter((q) => isTyped(q) || q.kind === 'use'))
        expect(q.full!.words!.filter((w) => CHINESE_COURSE.items.some((i) => i.text === w) && !mine.has(`zh:${w}`))).toEqual([]);
  });
});
