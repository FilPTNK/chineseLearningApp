import { CHINESE_OUTLINE as COURSE } from '../lib/chineseCourse';
import { applyPart, lessonParts } from '../lib/lessonParts';
import { newCard, type Card } from '../lib/srs';
import { createInitialState } from '../lib/storage';
import { defaultPlan, extraMinutes, forecast, groupLessons, logId, logLine, percentDone, readLog, readPlan, sumUp, type StudyPlan } from '../lib/studyPlan';

const NOW = new Date(2026, 11, 30, 9); // a Wednesday
const empty = { srs: {}, lessons: {} };
const plan = (patch: Partial<StudyPlan> = {}): StudyPlan => ({ ...defaultPlan(COURSE, empty, NOW), ...patch });
const card = (box: number, inDays: number): Card => ({ ...newCard(NOW.getTime()), box, nextDue: new Date(2026, 11, 30 + inDays, 20).getTime() });
const count = (day: { tasks: { kind: string; words: number }[] }, kind: string) => day.tasks.filter((t) => t.kind === kind).reduce((n, t) => n + t.words, 0);

describe('study plan', () => {
  it('sums a day up in one line and shows its lessons as one task', () => {
    const at = NOW.getTime();
    const log = [
      { at, kind: 'review' as const, words: 8, score: 88 },
      { at, kind: 'checkpoint' as const, words: 20, score: 90 },
      { at, kind: 'writing' as const, words: 5, score: 90 },
      ...[1, 2, 3].map((part) => ({ at, kind: 'lesson' as const, words: 3, score: 100, slug: 'numbers', part })),
      { at, kind: 'lesson' as const, words: 3, score: 77, slug: 'tones', part: 3 },
    ];
    expect(sumUp(log)).toEqual({ lessons: ['numbers', 'tones'], questions: 28, written: 5 });

    const srs = { 'zh:a': card(1, 0) };
    const { tasks } = forecast(COURSE, { srs, lessons: {} }, plan({ minutes: Array(7).fill(90) }), NOW).days[0];
    const lessons = tasks.filter((t) => t.kind === 'lesson');
    expect(lessons.length).toBeGreaterThan(1);
    const grouped = groupLessons(tasks);
    expect(grouped.map((t) => t.kind)).toEqual(['review', 'lesson']);
    expect(grouped[1]).toMatchObject({ lesson: lessons[0].lesson, more: lessons.length - 1, words: count({ tasks }, 'lesson') });
    expect(grouped.reduce((n, t) => n + t.minutes, 0)).toBeCloseTo(tasks.reduce((n, t) => n + t.minutes, 0));
    expect(groupLessons(tasks.slice(0, 2))).toEqual(tasks.slice(0, 2));
  });

  it('teaches every word of the levels once and finishes before its own default date', () => {
    const p = plan();
    const { days, finish, words, steps } = forecast(COURSE, empty, p, NOW);
    expect(p.goal).toBe('HSK 1');
    expect(words).toEqual({ done: 0, total: 300 });
    expect(steps).toEqual({ done: 0, total: 146 });
    expect(days.reduce((n, d) => n + count(d, 'lesson'), 0)).toBe(300);
    expect(finish! < p.date).toBe(true);
    expect(days.at(-1)!.day).toBe(p.date);
    expect(extraMinutes(COURSE, empty, p, NOW)).toBe(0);
  });

  it('brings a word back after 1, 3, 7 and 14 days', () => {
    // Everything is learned: only the four cards of today are left to follow.
    const lessons = COURSE.units.filter((u) => u.level === 'HSK 1').flatMap((u) => u.lessons);
    const srs = Object.fromEntries(lessons.map((l) => [l.id, card(5, 400)]));
    for (const w of 'abcd') srs[`zh:${w}`] = card(1, 0);
    const { days } = forecast(COURSE, { srs, lessons: {} }, plan({ date: '2027-02-28', checkpointWeeks: 0 }), NOW);
    expect(days.flatMap((d, i) => (count(d, 'review') ? [[i, count(d, 'review')]] : []))).toEqual([[0, 4], [1, 4], [4, 4], [11, 4], [25, 4], [39, 4], [53, 4]]);
  });

  it('puts reviews first but keeps the share of new lessons, and carries the rest over', () => {
    const srs = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`zh:w${i}`, card(2, -1)]));
    const { days } = forecast(COURSE, { srs, lessons: {} }, plan({ minutes: Array(7).fill(30) }), NOW);
    expect(days[0].tasks[0]).toMatchObject({ kind: 'review', words: 60 });
    expect(days[0].tasks.some((t) => t.kind === 'lesson')).toBe(true);
    expect(count(days[1], 'review')).toBe(60);
  });

  it('leaves rest days empty and still reviews what fell due on them', () => {
    const { days } = forecast(COURSE, { srs: { 'zh:a': card(2, 1) }, lessons: {} }, plan({ minutes: [20, 20, 20, 0, 20, 20, 20] }), NOW);
    expect(days[1]).toMatchObject({ day: '2026-12-31', rest: true, tasks: [] });
    expect(count(days[2], 'review')).toBeGreaterThanOrEqual(1);
  });

  it('counts what was done today, and moves on to the next part', () => {
    const lesson = COURSE.lessons[0];
    const p = plan({ minutes: Array(7).fill(10) });
    const before = forecast(COURSE, empty, p, NOW).days[0];
    expect(before.tasks).toMatchObject([{ kind: 'lesson', parts: { first: 1, last: 2, total: 3 } }]);
    const words = ['zh:好'];
    const state = applyPart(createInitialState(), { lessonId: lesson.id, part: 1, partCount: lessonParts(lesson.words).length, newWordIds: words, results: [{ id: 'zh:好', passed: true }], sentences: { right: 0, total: 0 } }, NOW.getTime());
    state.lessons[logId()] = { completedWordIds: [logLine({ at: NOW.getTime(), kind: 'lesson', words: 1, score: 91.6, slug: lesson.slug, part: 1 })] };
    const after = forecast(COURSE, state, p, NOW);
    expect(after.days[0].tasks).toMatchObject([{ kind: 'lesson', parts: { first: 2, last: 2 } }]);
    // Tomorrow: the word learned today and the one still to come, then the next part.
    expect(after.days[1].tasks.slice(0, 2)).toMatchObject([{ kind: 'review', words: 2 }, { kind: 'lesson', parts: { first: 3 } }]);
    expect(readLog(state.lessons)).toMatchObject([{ kind: 'lesson', score: 92, slug: lesson.slug, part: 1 }]);
  });

  it('sets a checkpoint on its weekday, as often as asked, once there is something to test', () => {
    const on = (weeks: number) => forecast(COURSE, empty, plan({ checkpointWeeks: weeks, checkpointDay: 5 }), NOW).days.filter((d) => d.tasks.some((t) => t.kind === 'checkpoint')).map((d) => d.day);
    expect(on(1).slice(0, 2)).toEqual(['2027-01-02', '2027-01-09']);
    expect(on(2).slice(0, 2)).toEqual(['2027-01-02', '2027-01-16']);
    expect(on(0)).toEqual([]);
  });

  it('says how much more time a near date needs, or that it is out of reach', () => {
    const near = extraMinutes(COURSE, empty, plan({ date: '2027-02-15' }), NOW)!;
    expect(near).toBeGreaterThan(0);
    expect(near).toBeLessThan(60);
    expect(extraMinutes(COURSE, empty, plan({ date: '2027-01-03' }), NOW)).toBeNull();
  });

  it('reads back what was saved and refuses anything broken', () => {
    const p = plan();
    expect(readPlan(JSON.parse(JSON.stringify(p)), COURSE)).toEqual(p);
    expect(readPlan(undefined, COURSE)).toBeNull();
    expect(readPlan({ ...p, goal: 'HSK 12' }, COURSE)).toBeNull();
    expect(readPlan({ ...p, minutes: Array(7).fill(0) }, COURSE)).toBeNull();
    expect(readLog({ [logId()]: { completedWordIds: ['nonsense', '5|dance|1|1||'] } })).toEqual([]);
  });

  it('plans five levels quickly', () => {
    const start = performance.now();
    const p = plan({ goal: 'HSK 5' });
    expect(forecast(COURSE, empty, p, NOW).words.total).toBe(3557);
    expect(performance.now() - start).toBeLessThan(500);
  });
});

describe('percentDone', () => {
  const task = { kind: 'review' as const, words: 5, minutes: 10 };
  const [entry] = readLog({ [logId('zh')]: { completedWordIds: [logLine({ at: 1, kind: 'review', words: 50, score: 20 })] } }, 'zh');
  it('goes by what is finished, not by how many answers were right', () => {
    expect(percentDone([], [task])).toBe(0);
    expect(percentDone([entry], [])).toBe(100);
    expect(percentDone([entry], [task])).toBe(50);
    expect(percentDone([], [])).toBe(0);
  });
});
