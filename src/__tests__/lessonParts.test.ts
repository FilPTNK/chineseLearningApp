import { beforeAll, describe, expect, it } from 'vitest';
import { CHINESE_COURSE, unitFiles } from '../data/chinese/source';
import { isTyped } from '../lib/courseQuiz';
import { clashes, soundsAlike } from '../lib/clashes';
import { createCourse, unitOfLesson, wordItem, type CourseLesson } from '../lib/course';
import { buildCourseReview, orderQuestion } from '../lib/courseQuiz';
import { addGuest } from '../lib/guestProgress';
import type { Question } from '../lib/hangulQuiz';
import { applyPart, canPractise, cardsOf, doneParts, grammarPart, lessonParts, lessonUpNext, partProgress, practiceByPart, reviewInLesson, type LessonPart } from '../lib/lessonParts';
import { askedWord, buildPartQuiz, gradePart, sentenceKey, toneVariants } from '../lib/partQuiz';
import { courseRoad } from '../lib/roadmap';
import { DAY_MS, newCard, review, type Card } from '../lib/srs';
import { createInitialState, loadState, saveState, type AppState } from '../lib/storage';
import { RADICAL_LIST, radicalsAlike } from '../lib/radicalScenes';
import { LESSON_SOUNDS } from '../lib/sounds';
import { registerNotes } from '../lib/wordScenes';
import { lastPartStart, missingPart, practiceRows, practisesWriting } from '../lib/writing';
import { mergeStates } from '../sync/merge';

function seededRandom(seed: number) {
  let x = seed * 7919;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

const NOW = Date.UTC(2026, 11, 29, 12);
const units = CHINESE_COURSE.units.filter((u) => u.level === 'HSK 1');
const COURSE = createCourse({ ...CHINESE_COURSE, units });
const { lessons, wordId } = COURSE;
const lessonOf = (slug: string) => lessons.find((l) => l.slug === slug)!;
const partsOf = (lesson: CourseLesson) => lessonParts(lesson.words.length);
const item = (text: string) => COURSE.items.find((i) => i.text === text)!;

beforeAll(() => unitFiles().slice(0, units.length).forEach(registerNotes));

/** The table in the design: how many words each part teaches, and the part with the grammar page. Unit reviews teach none. */
const PLAN: Record<string, [number[], number]> = {
  tones: [[1, 1, 1], 2], initials: [[1, 1, 1], 2], finals: [[1, 1, 1], 2], 'tone-changes': [[1, 1, 1], 2], numbers: [[3, 3, 2, 2], 4],
  name: [[3, 3, 3, 3], 3], 'to-be': [[3, 3, 3, 2], 3], family: [[3, 3, 2, 2], 3], have: [[3, 3, 3, 2], 3], friends: [[3, 3, 3, 2, 2], 4],
  'people-review': [[], 3], age: [[3, 3, 3, 3], 3], dates: [[3, 3, 3], 3], clock: [[3, 3, 3, 2], 3], routine: [[3, 3, 3, 3], 4],
  'time-review': [[], 3], likes: [[3, 3, 2, 2], 3], meals: [[3, 3, 3, 3], 4], want: [[3, 3, 2, 2], 3], money: [[3, 3, 2, 2], 3],
  'measure-words': [[3, 3, 3, 2, 2], 4], 'shopping-review': [[], 3], where: [[3, 3, 3, 2], 4], position: [[3, 3, 3, 3], 4],
  'there-is': [[3, 3, 3], 2], going: [[3, 3, 3], 3], transport: [[3, 3, 3], 3], 'places-review': [[], 3], 'can-learned': [[3, 3, 2], 2],
  'can-may': [[3, 3, 3, 2], 3], 'right-now': [[3, 3, 3], 2], describing: [[3, 3, 2, 2], 3], opinions: [[3, 3, 2], 3], 'abilities-review': [[], 3],
  finished: [[1, 1, 1], 2], changes: [[2, 2, 1], 2], giving: [[1, 1], 2], 'these-and-some': [[3, 3, 3, 2], 3], ordinals: [[2, 2, 1], 2],
  'events-review': [[], 3],
};

type Cards = Record<string, Card>;
const due = (box = 2): Card => ({ ...newCard(NOW - DAY_MS), box, lastReviewed: NOW - 2 * DAY_MS });
/** Someone who did every lesson before this one, and the parts before this part. */
function studied(lesson: CourseLesson, part: LessonPart): Cards {
  const before = lessons.slice(0, lessons.indexOf(lesson));
  const own = part.kind === 'words' ? lesson.words.slice(0, part.from) : lesson.words;
  return Object.fromEntries([
    ...before.flatMap((l) => [[l.id, due()] as const, ...l.words.map((w, i) => [wordId(w.text), due(1 + (i % 5))] as const)]),
    ...own.map((w) => [wordId(w.text), review(newCard(NOW), true, NOW)] as const),
  ]);
}

interface Case {
  name: string;
  lesson: CourseLesson;
  part: LessonPart;
  listen: boolean;
  quiz: Question[];
}
/** Runs a check on every part of every lesson, with and without a voice, for a steady learner and one who jumped in. */
function everyQuiz(check: (c: Case) => void, seeds = 20) {
  for (const lesson of lessons)
    for (const part of partsOf(lesson))
      for (const [who, cards] of [['steady', studied(lesson, part)], ['jumped in', {}]] as const)
        for (const listen of [true, false])
          for (let seed = 1; seed <= seeds; seed++) {
            const quiz = buildPartQuiz(COURSE, lesson, part, { cards, listen, sounds: true, now: NOW, random: seededRandom(seed) });
            check({ name: `${lesson.slug} ${part.number} (${who}, ${listen ? 'voice' : 'no voice'}, seed ${seed})`, lesson, part, listen, quiz });
          }
}
/** Kinds that use a word instead of naming it. */
const APPLIED: string[] = ['use', 'reply', 'situation'];

/** Checks on every quiz. They are all run in one pass, which takes a while: there are about 14,000 quizzes. */
const checks: { find: (c: Case) => string[]; found: string[] }[] = [];
function itAlways(name: string, find: (c: Case) => string[]) {
  const check = { find, found: [] as string[] };
  checks.push(check);
  it(name, () => expect(check.found.slice(0, 20)).toEqual([]));
}

describe('parts of a lesson', () => {
  it('splits all 40 lessons as designed, into 146 parts', () => {
    expect(Object.keys(PLAN).sort()).toEqual(lessons.map((l) => l.slug).sort());
    for (const lesson of lessons) {
      const parts = partsOf(lesson);
      const sizes = parts.filter((p) => p.kind === 'words').map((p) => p.to - p.from);
      expect([lesson.slug, sizes, grammarPart(lesson)]).toEqual([lesson.slug, ...PLAN[lesson.slug]]);
      expect(parts).toHaveLength(lesson.review ? 4 : sizes.length);
      expect(parts.map((p) => p.number)).toEqual(parts.map((_, i) => i + 1));
    }
    expect(lessons.reduce((n, l) => n + partsOf(l).length, 0)).toBe(146);
  });

  it('teaches new words in every part, evenly, three at most', () => {
    const sizes = Object.fromEntries([2, 3, 5, 8, 9, 10, 11, 12, 13].map((n) => [n, lessonParts(n).map((p) => p.to - p.from).join('/')]));
    expect(sizes).toEqual({ 2: '1/1', 3: '1/1/1', 5: '2/2/1', 8: '3/3/2', 9: '3/3/3', 10: '3/3/2/2', 11: '3/3/3/2', 12: '3/3/3/3', 13: '3/3/3/2/2' });
  });

  it('teaches every word and radical once, in order', () => {
    for (const lesson of lessons) {
      const cards = partsOf(lesson).filter((p) => p.kind === 'words').map((p) => cardsOf(lesson, p.from, p.to));
      expect(cards.flat()).toEqual(cardsOf(lesson));
      expect(cards.flat().filter((c) => !c.radical).map((c) => lesson.words[c.word])).toEqual(lesson.words);
      const radicals = cards.flat().flatMap((c) => (c.radical ? [{ radical: c.radical, before: c.word }] : []));
      expect(radicals).toEqual(lesson.radicals ?? []);
    }
  });

  it('spreads the written practice from the grammar part on, each exercise once', () => {
    for (const lesson of lessons.filter((l) => !l.review)) {
      const plan = practiceByPart(lesson);
      expect(plan.flat()).toHaveLength(lesson.practice.length);
      expect(new Set(plan.flat())).toEqual(new Set(lesson.practice));
      expect(plan.slice(0, grammarPart(lesson) - 1).flat()).toEqual([]);
      partsOf(lesson).forEach((part, i) => expect(plan[i].every((e) => canPractise(lesson, part, e))).toBe(true));
    }
  });
});

describe('questions of a part', () => {
  beforeAll(() => everyQuiz((c) => checks.forEach(({ find, found }) => found.push(...find(c).map((p) => `${c.name}: ${p}`)))), 180_000);

  itAlways('has 10 to 18 of them', ({ quiz }) => (quiz.length < 10 || quiz.length > 18 ? [`${quiz.length} questions`] : []));

  const lengths = new Map<string, number[]>();
  itAlways('is about as long in every part of a lesson', ({ name, lesson, quiz }) => {
    if (lesson.review) return [];
    const key = name.replace(/ \d \(/, ' (');
    const seen = [...(lengths.get(key) ?? []), quiz.length];
    lengths.set(key, seen);
    return Math.max(...seen) - Math.min(...seen) > 5 ? [seen.join()] : [];
  });

  itAlways('asks each new word three times, harder each time', ({ lesson, part, quiz }) => {
    if (part.kind !== 'words') return [];
    return lesson.words.slice(part.from, part.to).flatMap((w) => {
      const kinds = quiz.filter((q) => askedWord(q) === wordId(w.text)).map((q) => (q.kind === 'listen' ? 'read' : q.kind === 'dictate' ? 'write' : q.kind));
      // Put to use in the end, unless its sentence needs words of a later part.
      const applied = kinds.findIndex((k) => APPLIED.includes(k!));
      const byHand = practisesWriting(unitOfLesson(COURSE, lesson));
      const steps = applied < 0 ? [kinds.indexOf('meaning'), kinds.indexOf('read'), kinds.indexOf(byHand ? 'write' : 'pick')] : [kinds.indexOf('meaning'), kinds.indexOf(byHand ? 'write' : 'read'), applied];
      return steps.every((at, i) => at > (steps[i - 1] ?? -1)) ? [] : [`${w.text}: ${kinds.join()}`];
    });
  });

  // Counted over all quizzes: single ones differ with the words they have.
  const share = { applied: 0, total: 0 };
  const without = new Map<string, number>();
  itAlways('counts how many questions use words in a sentence or a moment', ({ lesson, part, quiz }) => {
    const applied = quiz.filter((q) => [...APPLIED, 'fill', 'hear', 'order', 'translate', 'type', 'free'].includes(q.kind)).length;
    share.applied += applied;
    share.total += quiz.length;
    if (!applied) without.set(`${lesson.slug} ${part.number}`, (without.get(`${lesson.slug} ${part.number}`) ?? 0) + 1);
    return [];
  });
  it('uses words in a sentence or a moment in about four questions of ten', () => {
    expect(share.applied / share.total).toBeGreaterThan(0.38);
    expect(share.applied / share.total).toBeLessThan(0.52);
    // The first lesson has only 好, 你好 and 再见, and asks about moments in its written practice.
    expect([...without.keys()].filter((part) => !part.startsWith('tones'))).toEqual([]);
  });

  const typedIn = new Map<string, number>();
  itAlways('ends with at most two sentences to type, written before answered', ({ lesson, part, quiz }) => {
    const typed = quiz.filter(isTyped).map((q) => q.kind);
    const key = `${lesson.slug} ${part.number}`;
    typedIn.set(key, Math.max(typedIn.get(key) ?? 0, typed.length));
    const last = quiz.slice(quiz.length - typed.length).every(isTyped);
    return last && typed.length <= 2 && !(typed[0] === 'free' && typed[1] === 'type') ? [] : [typed.join()];
  });
  it('has something to type in every part, once there are words for it', () => {
    expect([...typedIn].filter(([, n]) => !n).map(([key]) => key)).toEqual(['tones 1', 'tones 3']);
  });

  itAlways('adds tiles to a sentence that fit nowhere in it', ({ quiz }) =>
    quiz.filter((q) => q.kind === 'order').flatMap((q) => {
      const extra = [...q.options];
      q.pieces!.forEach((p) => extra.splice(extra.indexOf(p), 1));
      const near = extra.filter((e) => q.pieces!.some((p) => byText.has(p) && clashes(byText.get(p)!, byText.get(e)!)));
      return extra.length > 2 || near.length || q.options.length > 9 ? [`${q.answer} + ${extra}`] : [];
    }),
  );

  /** Every word a question asks for: one, those to be matched, or the one that fills the blank. */
  const asksFor = (q: Question) => (q.kind === 'match' ? q.pairs!.map((p) => p.id) : q.kind === 'fill' ? [wordId(q.answer)] : [askedWord(q)]);

  itAlways('asks no word more than four times', ({ quiz }) => {
    const times = new Map<string, number>();
    for (const q of quiz) for (const id of q.kind === 'fill' ? [] : asksFor(q)) if (id) times.set(id, (times.get(id) ?? 0) + 1);
    return [...times].filter(([, n]) => n > 4).map(([id, n]) => `${id} ${n} times`);
  });

  itAlways('brings back every word of the part before, and in the last part every word of the lesson', ({ lesson, part, quiz }) => {
    if (part.kind !== 'words' || part.number === 1) return [];
    const parts = partsOf(lesson);
    const from = part.number === parts.length ? 0 : parts[part.number - 2].from;
    const asked = new Set(quiz.flatMap(asksFor));
    return lesson.words.slice(from, part.from).filter((w) => !asked.has(wordId(w.text))).map((w) => `${w.text} left out`);
  });

  itAlways('puts sentences in order only once the pattern was explained', ({ lesson, part, quiz }) =>
    !lesson.review && part.number < grammarPart(lesson) && quiz.some((q) => q.kind === 'order' && q.item.id === lesson.id) ? ['orders a sentence'] : [],
  );

  it('asks more whole sentences as the lesson goes on', () => {
    const count = (n: number) =>
      lessons
        .filter((l) => !l.review)
        .map((l) => buildPartQuiz(COURSE, l, partsOf(l).at(n)!, { cards: {}, listen: false, now: NOW, random: seededRandom(3) }).filter((q) => ['hear', 'order', 'type', 'free'].includes(q.kind)).length)
        .reduce((a, b) => a + b, 0);
    expect(count(0)).toBeLessThan(count(1));
    expect(count(1)).toBeLessThan(count(-1));
  });

  itAlways('leaves two other questions between two about the same word', ({ quiz }) =>
    quiz.flatMap((q, i) => {
      const id = askedWord(q);
      return id && quiz.slice(i + 1, i + 3).some((other) => askedWord(other) === id) ? [`${id} too soon at ${i}`] : [];
    }),
  );

  const order = lessons.flatMap((l) => l.words.map((w) => w.text));
  itAlways('never shows a word that a later part teaches', ({ lesson, part, quiz }) => {
    if (part.kind !== 'words') return [];
    const later = new Set(lesson.words.slice(part.to).map((w) => w.text));
    // 女 is not shown by 女儿, which was taught before it.
    const longer = order.slice(0, order.indexOf(lesson.words[0].text) + part.to).filter((w) => w.length > 1);
    const glyphs = (lesson.radicals ?? []).filter((x) => x.before < part.to).map((x) => x.radical.glyph);
    const taught = new Set([...order.slice(0, order.indexOf(lesson.words[0].text) + part.to).join(''), ...glyphs]);
    return quiz.flatMap((q) => {
      const shown = [...(q.full?.words ?? []), ...(q.pairs ?? []).map((p) => p.text), ...(['pick', 'listen', 'use', 'order'].includes(q.kind) ? q.options : [q.item.text])];
      const tiles = q.kind === 'spell' ? q.options.filter((c) => !taught.has(c)) : [];
      const written = (['fill', 'translate', 'choice'].includes(q.kind) && q.item.id === lesson.id) || ['reply', 'situation'].includes(q.kind) ? longer.reduce((text, w) => text.replaceAll(w, ' '), [q.prompt!, ...q.options].join(' ')) : '';
      return [...shown.filter((w) => later.has(w)), ...tiles, ...[...later].filter((w) => written.includes(w))].map((w) => `${q.kind} shows ${w}`);
    });
  });

  // A radical is also a fair wrong answer in the part that shows it.
  const radicals = lessons.flatMap((l) => (l.radicals ?? []).map(({ radical }) => ({ id: '', text: radical.glyph, roman: radical.pinyin, sound: '', say: '' })));
  const byText = new Map([...radicals, ...COURSE.items].map((i) => [i.text, i]));
  itAlways('has one right answer to every choice', ({ lesson, quiz }) =>
    quiz.filter((q) => !isTyped(q)).map((q) => q.fallback ?? q).flatMap((q) => {
      // The very first lesson has three words, two of which are 好 and 你好.
      const first = lesson.slug === 'tones';
      if (q.kind === 'match') {
        const words = q.pairs!.map((p) => byText.get(p.text)!);
        const clash = words.some((a, i) => words.slice(i + 1).some((b) => clashes(a, b, first && words.length === 3)));
        const fair = words.length >= 3 && words.length <= 4 && new Set(q.options).size === words.length && [...q.options].sort().join() === q.pairs!.map((p) => p.meaning).sort().join();
        return fair && !clash ? [] : [`match ${words.map((w) => w.text)}`];
      }
      if (q.kind === 'order' || q.kind === 'spell') {
        const missing = [...(q.pieces ?? q.answer)].filter((piece) => !q.options.includes(piece));
        return missing.length || (q.kind === 'spell' && q.options.length !== [...q.answer].length + 2) ? [`${q.kind} ${q.answer}: ${q.options}`] : [];
      }
      const bad = q.options.filter((o) => o === q.answer).length !== 1 || new Set(q.options).size !== q.options.length || q.options.length < (q.kind === 'sound' ? 2 : 3);
      const clash = q.options.filter((o) => {
        if (o === q.answer) return false;
        if (q.kind === 'pick' || q.kind === 'listen') return clashes(q.item, byText.get(o)!, first && q.options.length === 3) || (q.kind === 'listen' && soundsAlike(q.item, byText.get(o)!));
        return q.kind === 'meaning' && COURSE.items.filter((i) => i.meaning === o).every((i) => clashes(q.item, i));
      });
      return bad || clash.length ? [`${q.kind} ${q.answer}: ${q.options.join(' | ')}`] : [];
    }),
  );

  itAlways('never gives the answer away in the question', ({ quiz }) =>
    quiz.flatMap((q) => {
      const leaks = [...q.options, q.item.meaning ?? ''].some((o) => /[一-鿿]/.test(o) && /[a-z]{3}/i.test(o));
      const pinyin = q.kind === 'hear' && /[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(q.answer);
      return leaks || pinyin ? [`${q.kind} ${q.item.text}: ${q.options}`] : [];
    }),
  );

  const heard = new Map<string, number>();
  itAlways('asks syllables by ear in Unit 1 only, of words taught by then, at most two a part', ({ lesson, part, quiz }) => {
    const byEar = quiz.filter((q) => q.kind === 'sound');
    const sets = LESSON_SOUNDS[lesson.slug];
    if (!sets) return byEar.length ? ['asks sounds'] : [];
    const key = `${lesson.slug} ${part.number}`;
    heard.set(key, Math.min(heard.get(key) ?? 9, byEar.length));
    const taught = new Set(lesson.words.slice(0, part.to).map((w) => w.text));
    const groups = new Set(sets.filter((x) => taught.has(x.word)).flatMap((x) => x.groups.map((g) => `sound:${g.join('-')}`)));
    return [...(byEar.length > 2 ? [`${byEar.length} by ear`] : []), ...byEar.filter((q) => !groups.has(q.item.id)).map((q) => q.item.id)];
  });
  it('asks at least one by ear in every part of Unit 1, but the one that is full with ten numbers', () => {
    expect([...heard].filter(([, n]) => n < 1).map(([part]) => part)).toEqual(['numbers 4']);
    expect(heard.size).toBe(16);
  });

  itAlways('has words written by hand in Unit 1 only: the new ones, and two earlier ones at most', ({ lesson, part, quiz }) => {
    const byHand = quiz.filter((q) => ['write', 'finish', 'dictate'].includes(q.kind));
    if (!practisesWriting(unitOfLesson(COURSE, lesson))) return byHand.length ? ['writes'] : [];
    const again = byHand.filter((q) => !lesson.words.slice(part.from, part.to).some((w) => wordId(w.text) === q.item.id));
    const broken = byHand.filter((q) => !q.cells?.some((c) => c.mode === 'quiz') || q.cells.map((c) => c.char).join('') !== q.answer || !q.fallback || q.fallback.item !== q.item);
    return [...(again.length > 2 ? [`${again.length} earlier words`] : []), ...broken.map((q) => `${q.kind} ${q.answer}`)];
  });

  itAlways('asks what every new radical means, and shows its picture while there is room', ({ lesson, part, quiz }) => {
    if (part.kind !== 'words') return quiz.some((q) => q.kind === 'radical') ? ['asks radicals'] : [];
    const taught = (lesson.radicals ?? []).filter((r) => r.before < part.to);
    const fresh = taught.filter((r) => r.before >= part.from).map((r) => `radical:${r.radical.id}`);
    const asked = quiz.filter((q) => q.kind === 'radical');
    const missing = fresh.filter((id) => !asked.some((q) => q.item.id === id && !q.picture));
    const unknown = asked.filter((q) => !taught.some((r) => `radical:${r.radical.id}` === q.item.id));
    const clash = asked.filter((q) => {
      const own = RADICAL_LIST.find((r) => `radical:${r.id}` === q.item.id)!;
      return q.options.length !== 4 || RADICAL_LIST.filter((r) => q.options.includes(q.picture ? r.glyph : r.meaning) && r.glyph !== own.glyph && r.meaning !== own.meaning).some((r) => radicalsAlike(own, r));
    });
    const pictures = asked.filter((q) => q.picture).length;
    const wanted = fresh.length ? Math.min(fresh.length, 4 - fresh.length) : Math.min(taught.length, 1);
    return [...missing, ...[...unknown, ...clash].map((q) => `${q.item.text}: ${q.options}`), ...(pictures === wanted || (pictures < wanted && quiz.length >= 14) ? [] : [`${pictures} pictures`])];
  });

  it('gives less and less help with a new character, and leaves out only a last part', () => {
    const rows = (word: string, known = '') => practiceRows(word, new Set(known)).map((row) => row.map((c) => `${c.char}${c.mode}${c.start}`).join(' '));
    expect(rows('你好', '好')).toEqual(['你trace0 你quiz1 你quiz0', '好quiz0']);
    expect(rows('谢谢')).toHaveLength(1);
    expect(rows('一')).toEqual(['一trace0 一quiz0']);
    expect(lastPartStart('好')).toBe(3);
    expect(lastPartStart('三')).toBeNull();
    expect(missingPart('你好')!.map((c) => [c.char, c.mode, c.start])).toEqual([['你', 'given', 0], ['好', 'quiz', 3]]);
    expect(missingPart('三')).toBeNull();
  });

  it('asks each round of new words in its own order', () => {
    const lesson = lessonOf('name');
    const orders = Array.from({ length: 20 }, (_, seed) => {
      const quiz = buildPartQuiz(COURSE, lesson, partsOf(lesson)[0], { cards: {}, listen: false, now: NOW, random: seededRandom(seed + 1) });
      return ['meaning', 'read', 'pick'].map((kind) => quiz.filter((q) => q.kind === kind && lesson.words.slice(0, 3).some((w) => wordId(w.text) === q.item.id)).map((q) => q.item.text).join());
    });
    expect(orders.filter(([a, b, c]) => a === b && b === c).length).toBeLessThan(5);
  });

  it('accepts a time before or after a person, and nothing else', () => {
    const accepts = (slug: string, text: string) => {
      const lesson = lessonOf(slug);
      const sentence = [...lesson.examples, ...lesson.dialogue].find((x) => x.text === text)!;
      return orderQuestion(COURSE, lesson, sentence, seededRandom(1))!.accept;
    };
    expect(accepts('dates', '今天几月几号？')).toEqual([]);
    const all = lessons.flatMap((l) => [...l.examples, ...l.dialogue].flatMap((x) => orderQuestion(COURSE, l, x, seededRandom(1))?.accept ?? []));
    expect(all.length).toBeGreaterThan(5);
    expect(all.filter((a) => /^[几是不十五来下]/.test(a))).toEqual([]);
    expect(all).toContain('你这个星期做什么了');
  });

  const counts = new Map<string, number>();
  itAlways('never repeats a question, and needs no voice', ({ name, listen, quiz }) => {
    const keys = quiz.map((q) => (q.kind === 'match' ? q.pairs!.map((p) => p.id).sort().join() : askedWord(q) || q.kind === 'radical' || q.kind === 'sound' ? `${q.kind} ${q.picture ?? ''} ${q.item.id}` : sentenceKey(q.full!.text)));
    const out = keys.filter((k, i) => keys.indexOf(k) !== i).map((k) => `repeats ${k}`);
    if (!listen && quiz.some((q) => q.kind === 'listen' || q.kind === 'dictate' || (q.kind === 'hear' && !q.written))) out.push('plays sound');
    const key = name.replace(/(no )?voice/, '');
    if (listen) counts.set(key, quiz.length);
    // A voice adds ways to ask, and so at most one more question about few words.
    else if (quiz.length < counts.get(key)! - 1) out.push(`${quiz.length} questions, ${counts.get(key)} with a voice`);
    return out;
  });

  it('mixes in what is due from earlier lessons and what was missed in this one', () => {
    const lesson = lessonOf('family');
    const [first, second, third] = partsOf(lesson);
    const old = buildPartQuiz(COURSE, lesson, first, { cards: studied(lesson, first), listen: false, now: NOW, random: seededRandom(1) }).filter((q) => q.kind !== 'match' && q.item.id !== lesson.id && !lesson.words.some((w) => wordId(w.text) === q.item.id));
    expect(old.length).toBeGreaterThanOrEqual(2);
    expect(old.filter((q) => q.item.id.startsWith('zh:lesson:')).length).toBeLessThanOrEqual(1);

    for (const missed of lesson.words.slice(0, first.to)) {
      const cards = { ...studied(lesson, second), [wordId(missed.text)]: newCard(NOW) };
      const quiz = (part: LessonPart) => buildPartQuiz(COURSE, lesson, part, { cards, listen: false, now: NOW, random: seededRandom(2) }).map(askedWord);
      expect(quiz(second)).toContain(wordId(missed.text));
      // Its turn would be a part later, but a missed word doesn't wait.
      expect(quiz(third)).toContain(wordId(missed.text));
    }
  });
});

describe('words coming back', () => {
  it('at growing distances: in the next part, then two parts later', () => {
    const lesson = lessonOf('friends');
    const asked = partsOf(lesson).map((part) => {
      const ids = Array.from({ length: 20 }, (_, seed) => buildPartQuiz(COURSE, lesson, part, { cards: studied(lesson, part), listen: false, now: NOW, random: seededRandom(seed + 1) }).flatMap((q) => q.pairs?.map((p) => p.id) ?? [askedWord(q)]));
      return lesson.words.slice(0, 3).every((w) => ids.every((list) => list.includes(wordId(w.text))));
    });
    expect(asked.slice(0, 4)).toEqual([true, true, false, true]);
  });
});

describe('words that mean or sound the same', () => {
  it('are told apart', () => {
    for (const [a, b] of [['商店', '店'], ['哪儿', '哪里'], ['这儿', '这里'], ['能', '可以'], ['睡', '睡觉'], ['家', '家人'], ['早上', '上午'], ['号', '日'], ['想', '要'], ['没事', '没关系'], ['正在', '现在']])
      expect([a, b, clashes(item(a), item(b))]).toEqual([a, b, true]);
    for (const [a, b] of [['他', '她'], ['在', '再'], ['是', '事'], ['坐', '做']]) expect(soundsAlike(item(a), item(b))).toBe(true);
    expect(clashes(item('我'), item('你'))).toBe(false);
    expect([clashes(item('好'), item('你好')), clashes(item('好'), item('你好'), true)]).toEqual([true, false]);
  });

  it('are never offered together in review either', () => {
    for (const [a, b] of [['商店', '店'], ['哪儿', '哪里'], ['他', '她'], ['在', '再']])
      for (let seed = 1; seed <= 60; seed++) {
        const [q] = buildCourseReview(COURSE, [wordId(a)], { listen: true, random: seededRandom(seed) });
        if (q.kind === 'listen') expect(q.options).not.toContain(b);
        if (q.kind === 'meaning' && item(a).meaning !== item(b).meaning && clashes(item(a), item(b))) expect(q.options).not.toContain(item(b).meaning);
      }
  });

  it('changes only tones that stay as written', () => {
    expect(toneVariants(item('好')).sort()).toEqual(['hāo', 'háo', 'hào'].sort());
    expect(toneVariants(item('你好')).every((v) => v.startsWith('nǐ '))).toBe(true);
    expect(toneVariants(item('不'))).toEqual([]);
    expect(toneVariants(item('吗'))).toEqual([]);
    expect(toneVariants(item('喂'))).toEqual([]);
    expect(toneVariants(item('哪儿'))).toContain('nàr');
  });
});

const HOUR = 60 * 60 * 1000;
/** Studies one part; `right` decides each answer. */
function study(state: AppState, lesson: CourseLesson, part: LessonPart, now: number, right: (q: Question) => boolean = () => true): AppState {
  const quiz = buildPartQuiz(COURSE, lesson, part, { cards: state.srs, listen: false, now, random: seededRandom(5) });
  const newWordIds = part.kind === 'words' ? lesson.words.slice(part.from, part.to).map((w) => wordId(w.text)) : [];
  const answers = quiz.map((question) => ({ question, correct: right(question) }));
  const grades = gradePart(answers, lesson, (id) => newWordIds.includes(id) && !state.srs[id]);
  return applyPart(state, { lessonId: lesson.id, part: part.number, partCount: partsOf(lesson).length, newWordIds, ...grades }, now);
}

describe('spaced repetition in a lesson', () => {
  const lesson = lessonOf('name');
  const parts = partsOf(lesson);

  it('leaves every word in box 2 after four perfect parts in an hour', () => {
    const state = parts.reduce((s, part, i) => study(s, lesson, part, NOW + i * 10 * 60 * 1000), createInitialState());
    expect(Object.keys(state.srs).sort()).toEqual([lesson.id, ...lesson.words.map((w) => wordId(w.text))].sort());
    expect(Object.values(state.srs).map((c) => c.box)).toEqual(Object.values(state.srs).map(() => 2));
  });

  it('moves a card up only when it is due, and down whenever it is missed', () => {
    const card: Card = { box: 4, nextDue: NOW + 5 * DAY_MS, lastReviewed: NOW - DAY_MS, reviews: 3, lapses: 0 };
    expect(reviewInLesson(card, true, NOW)).toBe(card);
    expect(reviewInLesson(card, false, NOW)).toMatchObject({ box: 1, nextDue: NOW });
    expect(reviewInLesson({ ...card, nextDue: NOW + 7 * HOUR }, true, NOW).box).toBe(5);
    expect(reviewInLesson(undefined, true, NOW)).toMatchObject({ box: 2, nextDue: NOW + DAY_MS });
    expect(reviewInLesson(undefined, false, NOW)).toMatchObject({ box: 1, nextDue: NOW });
  });

  it('grades a new word by its last question, an old one by its first, and no word by a sentence', () => {
    const word = (kind: Question['kind'], text: string): Question => ({ kind, item: wordItem(wordId, { text, roman: '', en: '' }), answer: '', options: [] });
    const sentence = { ...word('hear', '我'), item: { ...item('我'), id: lesson.id } };
    const graded = gradePart(
      [
        { question: word('meaning', '我'), correct: false },
        { question: word('read', '好'), correct: false },
        { question: word('match', '我'), correct: false },
        { question: sentence, correct: false },
        { question: word('pick', '好'), correct: true },
        { question: word('pick', '我'), correct: true },
      ],
      lesson,
      (id) => id === 'zh:我',
    );
    expect(graded).toEqual({ results: [{ id: 'zh:我', passed: true }, { id: 'zh:好', passed: false }], sentences: { right: 0, total: 1 } });
  });
});

describe('finishing parts', () => {
  const lesson = lessonOf('name');
  const parts = partsOf(lesson);
  const at = (state: AppState) => partProgress(state, 'HSK 1', lesson);

  it('finishes the lesson once every part is done, in any order', () => {
    const order = [3, 0, 2, 1].map((i) => parts[i]);
    let state = createInitialState();
    order.forEach((part, i) => {
      expect(state.srs).not.toHaveProperty([lesson.id]);
      expect(at(state)).toEqual({ done: i, total: 4 });
      state = study(state, lesson, part, NOW + i * HOUR);
    });
    expect(state.srs).toHaveProperty([lesson.id]);
    expect(at(state)).toEqual({ done: 4, total: 4 });
  });

  it('creates no cards for words that a skipped part teaches', () => {
    const state = study(createInitialState(), lesson, parts[3], NOW);
    expect(Object.keys(state.srs)).toEqual(expect.arrayContaining(lesson.words.slice(9).map((w) => wordId(w.text))));
    expect(Object.keys(state.srs)).toHaveLength(3);
    expect(Object.values(state.activity)).toEqual([3 + 1]);
  });

  it('ignores marks from another way of splitting the lesson', () => {
    const old = { ...createInitialState(), lessons: { [lesson.id]: { completedWordIds: ['zh:我', 'part:1', 'part:2', 'part:1/5'] } } };
    expect(at(old)).toEqual({ done: 0, total: 4 });
    expect(at(study(old, lesson, parts[0], NOW))).toEqual({ done: 1, total: 4 });
  });

  it('counts each changed card and the part itself as activity', () => {
    const once = study(createInitialState(), lesson, parts[0], NOW);
    expect(Object.values(once.activity)).toEqual([3 + 1]);
    expect(Object.values(study(once, lesson, parts[0], NOW + HOUR).activity)).toEqual([3 + 1 + 1]);
  });

  it('treats a lesson finished before parts existed as done', () => {
    const state = { ...createInitialState(), srs: { [lesson.id]: newCard(NOW) }, lessons: { [lesson.id]: { completedWordIds: ['zh:我', lesson.id] } } };
    expect(doneParts(state, lesson.id, 4).size).toBe(4);
    expect(study(state, lesson, parts[1], NOW).srs[lesson.id]).toBe(state.srs[lesson.id]);
  });

  it('keeps the marks through saving, merging devices and adding guest progress', () => {
    const marks = (s: AppState) => s.lessons[lesson.id].completedWordIds.filter((id) => id.startsWith('part:')).sort();
    const here = study(createInitialState(), lesson, parts[0], NOW);
    const there = study(createInitialState(), lesson, parts[1], NOW);
    const store = new Map<string, string>();
    const kv = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    saveState(here, kv);
    expect(loadState(kv)).toEqual(here);
    for (const state of [mergeStates(here, there), addGuest({ ...here, syncedUserId: 'me' }, there)]) {
      expect(marks(state)).toEqual(['part:1/4', 'part:2/4']);
      expect(at(state)).toEqual({ done: 2, total: 4 });
      expect(Object.keys(state.srs).filter((id) => id.includes('part:'))).toEqual([]);
    }
  });

  it('shows parts on the road and goes on with the lesson left halfway', () => {
    const state = study(createInitialState(), lesson, parts[0], NOW);
    const stops = courseRoad(CHINESE_COURSE, 'HSK 1', state).flatMap((u) => u.stops);
    expect(stops.filter((s) => s.state === 'next')).toEqual([expect.objectContaining({ id: lesson.id, action: 'Continue', parts: { done: 1, total: 4 } })]);
    expect(lessonUpNext(CHINESE_COURSE.units, state)).toBe(CHINESE_COURSE.lessons.find((l) => l.id === lesson.id));
    expect(lessonUpNext(CHINESE_COURSE.units, createInitialState())).toBe(CHINESE_COURSE.lessons[0]);
  });

  it('leaves the other levels whole', () => {
    expect(courseRoad(CHINESE_COURSE, 'HSK 2', createInitialState()).flatMap((u) => u.stops).every((s) => s.parts === undefined)).toBe(true);
  });
});
