import type { OutlineLesson } from './chineseCourse';
import type { Outline } from './course';
import type { Language } from './language';
import { doneParts, lessonParts, SPLIT_LEVELS } from './lessonParts';
import type { Card } from './srs';
import type { AppState } from './storage';
import { dayKey } from './streak';
import { addDays, addLesson, checkpointTask, forecast, MAX_PACE, parseDay, readLog, weekdayOf, type LogEntry, type PlanTask, type PlanWeek, type Step, type StudyPlan } from './studyPlan';

/**
 * The week on the learner's plan. Unlike the outlook, it is stored and stays as it is until everything in it is done,
 * however long that takes: a slow week is never changed. Any of its days can be studied early, and the next week is
 * only made once this one is finished, with more in it when it was finished early.
 */
type Course = Pick<Outline<OutlineLesson>, 'units'> & { language?: Language };
type Progress = Pick<AppState, 'srs' | 'lessons'>;
type Cards = Record<string, Card>;

/** One week can at most double what the next one holds. */
const MAX_SPEED = 2;

export interface WeekDay {
  day: string;
  rest: boolean;
  /** What was planned for this day and is finished, and other work done on its date. */
  done: LogEntry[];
  tasks: PlanTask[];
}

const keyOf = (slug: string, part?: number) => (part ? `${slug}:${part}` : slug);

/** The step a key stands for; undefined when the lesson has left the course. */
function stepOf(course: Course, key: string): Step | undefined {
  const [slug, number] = key.split(':');
  for (const unit of course.units) {
    const lesson = unit.lessons.find((l) => l.slug === slug);
    if (!lesson) continue;
    if (!SPLIT_LEVELS.has(unit.level)) return { lesson, words: lesson.words, last: true, box: 1 };
    const parts = lessonParts(lesson.words);
    const part = parts.find((p) => p.number === Number(number));
    return part && { lesson, part: part.number, total: parts.length, words: part.kind === 'words' ? part.to - part.from : 0, last: part.number === parts.length, box: 2 };
  }
  return undefined;
}

const isDone = (progress: Progress, { lesson, part, total }: Step) =>
  part ? doneParts(progress, lesson.id, total!, lesson.ids).has(part) : lesson.id in progress.srs;

const checkpointOf = (log: LogEntry[], week: PlanWeek) => log.find((e) => e.kind === 'checkpoint' && e.at >= week.at);

/** Seven days from `start`, filled with the next lessons at the learner's pace. */
export function makeWeek(course: Course, progress: Progress, plan: StudyPlan, now: Date, writing: Cards, start = now, number = 1, pace = 1): PlanWeek {
  const checkpointWeeks = plan.checkpointWeeks && (number - 1) % plan.checkpointWeeks === 0 ? 1 : 0;
  const week: PlanWeek = { number, start: dayKey(start), at: now.getTime(), pace, days: [] };
  const { days } = forecast(course, progress, { ...plan, checkpointWeeks, week }, start, writing);
  week.days = Array.from({ length: 7 }, (_, i) => {
    const tasks = days[i]?.tasks ?? [];
    const steps = tasks.flatMap(({ lesson, parts }) =>
      !lesson ? [] : parts ? Array.from({ length: parts.last - parts.first + 1 }, (_, n) => keyOf(lesson.slug, parts.first + n)) : [keyOf(lesson.slug)],
    );
    return tasks.some((t) => t.kind === 'checkpoint') ? { steps, checkpoint: true } : { steps };
  });
  return week;
}

/** How much faster than planned a finished week went: 2 when two days' lessons took one. Never below 1. */
function speedOf(plan: StudyPlan, week: PlanWeek, log: LogEntry[]): number {
  const keys = new Set(week.days.flatMap((d) => d.steps));
  // The first time each step was done: studying it again later is not slowness.
  const first = new Map<string, number>();
  for (const e of log) {
    const key = keyOf(e.slug ?? '', e.part);
    if (e.kind === 'lesson' && e.at >= week.at && keys.has(key) && !first.has(key)) first.set(key, e.at);
  }
  if (!first.size) return 1;
  const studied = new Set([...first.values()].map((at) => dayKey(new Date(at))));
  const finish = [...studied].sort().at(-1)!;
  const from = [week.start, ...studied].sort()[0];
  // Study days that went by, not only those used: a whole week crammed into its last evening was not a fast one.
  let used = 0;
  for (let date = parseDay(from); dayKey(date) <= finish; date = addDays(date, 1)) if (plan.minutes[weekdayOf(date)] || studied.has(dayKey(date))) used++;
  const planned = week.days.filter((d) => d.steps.length).length;
  return Math.min(MAX_SPEED, Math.max(1, planned / Math.max(1, used)));
}

function isFinished(course: Course, progress: Progress, week: PlanWeek, now: Date, log: LogEntry[]): boolean {
  const steps = week.days.flatMap((d) => d.steps);
  // With every lesson learned there are only reviews left, so the week ends with the calendar.
  if (!steps.length) return dayKey(now) > dayKey(addDays(parseDay(week.start), 6));
  return steps.every((key) => {
    const step = stepOf(course, key);
    return !step || isDone(progress, step);
  }) && (!week.days.some((d) => d.checkpoint) || Boolean(checkpointOf(log, week)));
}

/** The stored week, or the one that follows once it is finished. */
export function currentWeek(course: Course, progress: Progress, plan: StudyPlan, now: Date, writing: Cards = {}): PlanWeek {
  const { week } = plan;
  if (!week) return makeWeek(course, progress, plan, now, writing);
  const log = readLog(progress.lessons, course.language);
  if (!isFinished(course, progress, week, now, log)) return week;
  // After studying today, the new week begins tomorrow; its lessons can be opened at once.
  const studiedToday = log.some((e) => dayKey(new Date(e.at)) === dayKey(now));
  const pace = Math.min(MAX_PACE, Math.round(week.pace * speedOf(plan, week, log) * 100) / 100);
  return makeWeek(course, progress, plan, now, writing, addDays(now, studiedToday ? 1 : 0), week.number + 1, pace);
}

/** A plan saved from its settings. The week is made again from today only when what it holds would change. */
export function changePlan(course: Course, progress: Progress, saved: StudyPlan | null, draft: StudyPlan, now: Date, writing: Cards = {}): StudyPlan {
  const content = ({ from, goal, minutes, checkpointWeeks, checkpointDay }: StudyPlan) => JSON.stringify([from, goal, minutes, checkpointWeeks, checkpointDay]);
  if (saved?.week && content(saved) === content(draft)) return { ...draft, week: saved.week };
  return { ...draft, week: makeWeek(course, progress, draft, now, writing, now, saved?.week?.number, saved?.week?.pace) };
}

/** The seven days with what is done and left. `due` are today's reviews: they follow the memory schedule, so only today has them. */
export function weekDays(course: Course, progress: Progress, plan: StudyPlan, week: PlanWeek, now: Date, due: PlanTask[]): WeekDay[] {
  const log = readLog(progress.lessons, course.language);
  const keys = new Set(week.days.flatMap((d) => d.steps));
  const checked = checkpointOf(log, week);
  return week.days.map(({ steps, checkpoint }, i) => {
    const date = addDays(parseDay(week.start), i);
    const day = dayKey(date);
    const tasks: PlanTask[] = day === dayKey(now) ? [...due] : [];
    const done = log.filter((e) => dayKey(new Date(e.at)) === day && e.kind !== 'checkpoint' && !(e.kind === 'lesson' && keys.has(keyOf(e.slug ?? '', e.part))));
    for (const key of steps) {
      const step = stepOf(course, key);
      if (!step) continue;
      if (isDone(progress, step)) done.push({ at: 0, kind: 'lesson', words: step.words, score: 0, slug: step.lesson.slug, part: step.part });
      else addLesson(tasks, step);
    }
    if (checkpoint) {
      if (checked) done.push(checked);
      else tasks.push(checkpointTask());
    }
    return { day, rest: !steps.length && !plan.minutes[weekdayOf(date)], done, tasks };
  });
}

/** What to do now: today's reviews, and the lessons of the first day not finished yet, unless a day's lessons were finished today already. */
export function todayOf(course: Course, progress: Progress, week: PlanWeek, days: WeekDay[], now: Date, due: PlanTask[]): WeekDay {
  const today = dayKey(now);
  const log = readLog(progress.lessons, course.language).filter((e) => dayKey(new Date(e.at)) === today);
  const planned = (d: WeekDay) => d.tasks.filter((t) => t.kind === 'lesson' || t.kind === 'checkpoint');
  const next = days.find((d) => planned(d).length);
  const enough = week.days.some((d, i) => !planned(days[i]).length && d.steps.some((key) => log.some((e) => e.kind === 'lesson' && keyOf(e.slug ?? '', e.part) === key)));
  return {
    day: today,
    rest: days.find((d) => d.day === today)?.rest ?? false,
    done: log,
    tasks: next && next.day <= today && !enough ? [...due, ...planned(next)] : due,
  };
}
