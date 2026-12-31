import { CHINESE_OUTLINE as COURSE } from '../lib/chineseCourse';
import { applyPart, lessonParts } from '../lib/lessonParts';
import { createInitialState, type AppState } from '../lib/storage';
import { addDays, defaultPlan, forecast, logId, logLine, readPlan, type PlanWeek, type StudyPlan } from '../lib/studyPlan';
import { changePlan, currentWeek, todayOf, weekDays } from '../lib/studyWeek';

const NOW = new Date(2026, 11, 30, 9); // a Wednesday
const course = { ...COURSE, language: 'zh' as const };
const on = (days: number) => addDays(NOW, days);
const at = (days: number) => on(days).getTime() + 10 * 3_600_000;
const fresh = createInitialState();
const base = (patch: Partial<StudyPlan> = {}): StudyPlan => ({ ...defaultPlan(course, fresh, NOW), checkpointWeeks: 0, ...patch });
const withWeek = (plan: StudyPlan, state: AppState = fresh, now = NOW) => ({ ...plan, week: currentWeek(course, state, plan, now) });
const minutesIn = (week: PlanWeek) => week.days.flatMap((d) => d.steps).length;

/** Does planned steps on a day, as the lesson page saves them. */
function study(state: AppState, steps: string[], day: number): AppState {
  return steps.reduce((s, key) => {
    const [slug, part] = key.split(':');
    const lesson = COURSE.lessons.find((l) => l.slug === slug)!;
    const next = applyPart(s, { lessonId: lesson.id, part: Number(part), partCount: lessonParts(lesson.words).length, newWordIds: [], results: [], sentences: { right: 0, total: 0 } }, at(day));
    const lines = s.lessons[logId()]?.completedWordIds ?? [];
    return { ...next, lessons: { ...next.lessons, [logId()]: { completedWordIds: [...lines, logLine({ at: at(day), kind: 'lesson', words: 3, score: 90, slug, part: Number(part) })] } } };
  }, state);
}
const checkpoint = (state: AppState, day: number): AppState => ({
  ...state,
  lessons: { ...state.lessons, [logId()]: { completedWordIds: [...(state.lessons[logId()]?.completedWordIds ?? []), logLine({ at: at(day), kind: 'checkpoint', words: 20, score: 80 })] } },
});

describe('study week', () => {
  it('holds seven days of the next lessons, and nothing after them', () => {
    const { week } = withWeek(base());
    expect(week).toMatchObject({ number: 1, start: '2026-12-30', pace: 1 });
    expect(week.days).toHaveLength(7);
    expect(week.days.every((d) => d.steps.length > 0)).toBe(true);
    expect(week.days[0].steps[0]).toBe(`${COURSE.lessons[0].slug}:1`);
  });

  it('stays the same until it is finished, however late', () => {
    const plan = withWeek(base());
    const all = plan.week.days.flatMap((d) => d.steps);
    const state = study(fresh, all.slice(0, -1), 1);
    expect(currentWeek(course, state, plan, on(40))).toBe(plan.week);
    const next = currentWeek(course, study(state, all.slice(-1), 40), plan, on(41));
    expect(next).toMatchObject({ number: 2, start: '2027-02-09', pace: 1 });
    expect(next.days[0].steps.some((s) => all.includes(s))).toBe(false);
  });

  it('gives more after a week finished early, and never less after a slow one', () => {
    const plan = withWeek(base());
    const { days } = plan.week;
    // Two days of lessons in each day: seven days take four.
    const early = days.reduce((s, d, i) => study(s, d.steps, Math.floor(i / 2)), fresh);
    const next = currentWeek(course, early, plan, new Date(at(3)));
    expect(next).toMatchObject({ number: 2, start: '2027-01-03', pace: 1.75 });
    expect(minutesIn(next)).toBeGreaterThan(minutesIn(plan.week) * 1.3);

    const slow = days.reduce((s, d, i) => study(s, d.steps, i * 2), fresh);
    expect(currentWeek(course, slow, plan, on(12))).toMatchObject({ pace: 1 });
    const crammed = study(fresh, days.flatMap((d) => d.steps), 6);
    expect(currentWeek(course, crammed, plan, on(6)).pace).toBe(1);
    const oneDay = study(fresh, days.flatMap((d) => d.steps), 0);
    expect(currentWeek(course, oneDay, plan, on(1)).pace).toBe(2);
    // An easy week after a raised pace keeps the pace.
    const raised = { ...plan, week: { ...plan.week, pace: 1.5 } };
    expect(currentWeek(course, slow, raised, on(12)).pace).toBe(1.5);
  });

  it('shows a day studied early as done, and opens the rest', () => {
    const plan = withWeek(base());
    const state = study(study(fresh, plan.week.days[0].steps, 0), plan.week.days[2].steps, 0);
    const days = weekDays(course, state, plan, plan.week, NOW, []);
    expect(days[2]).toMatchObject({ day: '2027-01-01', tasks: [] });
    expect(days[2].done.map((e) => e.kind)).toContain('lesson');
    expect(days[1].tasks.length).toBeGreaterThan(0);
    expect(todayOf(course, state, plan.week, days, NOW, []).tasks).toEqual([]);
  });

  it('offers the first day left when behind, one day at a time', () => {
    const plan = withWeek(base());
    const lesson = (state: AppState, now: Date) => todayOf(course, state, plan.week, weekDays(course, state, plan, plan.week, now, []), now, []).tasks;
    expect(lesson(fresh, on(9))).toEqual(weekDays(course, fresh, plan, plan.week, on(9), [])[0].tasks);
    const state = study(fresh, plan.week.days[0].steps, 9);
    expect(lesson(state, on(9))).toEqual([]);
    expect(lesson(state, on(10))).toEqual(weekDays(course, state, plan, plan.week, on(10), [])[1].tasks);
  });

  it('waits for the checkpoint, which comes as often as asked', () => {
    const plan = withWeek(base({ checkpointWeeks: 2 }));
    expect(plan.week.days.findIndex((d) => d.checkpoint)).toBe(3); // Saturday
    const state = study(fresh, plan.week.days.flatMap((d) => d.steps), 6);
    expect(currentWeek(course, state, plan, on(7))).toBe(plan.week);
    const next = currentWeek(course, checkpoint(state, 7), plan, on(8));
    expect(next.number).toBe(2);
    expect(next.days.some((d) => d.checkpoint)).toBe(false);
  });

  it('goes on with reviews alone once every lesson is done', () => {
    const lessons = COURSE.units.filter((u) => u.level === 'HSK 1').flatMap((u) => u.lessons);
    const state = { ...fresh, srs: Object.fromEntries(lessons.map((l) => [l.id, { box: 5, nextDue: at(400), lastReviewed: null, reviews: 1, lapses: 0 }])) };
    const plan = { ...base({ goal: 'HSK 1', from: 'HSK 1' }) };
    const week = currentWeek(course, state, plan, NOW);
    expect(minutesIn(week)).toBe(0);
    expect(currentWeek(course, state, { ...plan, week }, on(6))).toBe(week);
    expect(currentWeek(course, state, { ...plan, week }, on(7)).number).toBe(2);
  });

  it('makes the week again only when the settings change what is in it', () => {
    const saved = withWeek(base());
    expect(changePlan(course, fresh, saved, { ...saved, date: '2028-01-01' }, on(2)).week).toBe(saved.week);
    const more = changePlan(course, fresh, saved, { ...saved, minutes: Array(7).fill(60) }, on(2)).week!;
    expect(more).toMatchObject({ number: 1, start: '2027-01-01' });
    expect(minutesIn(more)).toBeGreaterThan(minutesIn(saved.week));
  });

  it('is read back as saved, dropped when broken, and shortens the outlook at a faster pace', () => {
    const plan = withWeek(base());
    expect(readPlan(JSON.parse(JSON.stringify(plan)), course)).toEqual(plan);
    expect(readPlan({ ...plan, week: { ...plan.week, days: [] } }, course)?.week).toBeUndefined();
    const fast = { ...plan, week: { ...plan.week, pace: 2 } };
    expect(forecast(course, fresh, fast, NOW).finish! < forecast(course, fresh, plan, NOW).finish!).toBe(true);
  });
});
