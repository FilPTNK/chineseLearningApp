import type { OutlineLesson } from './chineseCourse';
import type { Outline } from './course';
import type { Language } from './language';
import { doneParts, lessonParts, lessonUpNext, SPLIT_LEVELS } from './lessonParts';
import { DAY_MS, INTERVAL_DAYS, MAX_BOX, type Card } from './srs';
import type { AppState } from './storage';
import { dayKey } from './streak';

/**
 * The study plan: a calendar of what to do each day to finish some levels by a date.
 *
 * It is built around spaced repetition. Each day first gets the cards that are due, up to a share of its time, then
 * new lessons. Days ahead are worked out by playing the review schedule forward: a word taught today is due tomorrow,
 * then after 3, 7 and 14 days. Nothing of this is stored. Only the settings are, and a log of what was done, so the
 * plan always starts from where the learner really is and a missed day needs no catching up by hand.
 */
export interface StudyPlan {
  /** Levels to study, first and last, such as `HSK 1` or `Part 1`. */
  from: string;
  goal: string;
  /** Local day to be done by (YYYY-MM-DD). */
  date: string;
  /** Minutes for each weekday, Monday first. 0 is a rest day. */
  minutes: number[];
  /** Weeks between checkpoints. 0 is never. */
  checkpointWeeks: number;
  /** Weekday of the checkpoint, 0 is Monday. */
  checkpointDay: number;
  /** Local day the plan began. */
  startedAt: string;
}

export type TaskKind = 'lesson' | 'review' | 'writing' | 'checkpoint';

export interface PlanTask {
  kind: TaskKind;
  /** New words, or cards to review. */
  words: number;
  minutes: number;
  lesson?: OutlineLesson;
  /** First and last part to do, and how many the lesson has. */
  parts?: { first: number; last: number; total: number };
}

export interface PlanDay {
  day: string;
  tasks: PlanTask[];
  rest: boolean;
  /** Words of the plan's levels taught by the end of the day. */
  learned: number;
}

export interface Forecast {
  /** From today to the goal date, or to the last lesson when that is later. */
  days: PlanDay[];
  /** Day of the last lesson; null when it is more than MAX_DAYS away. */
  finish: string | null;
  /** Words and pieces of lessons in the plan's levels, and how many are done already. */
  words: { done: number; total: number };
  steps: { done: number; total: number };
}

export interface LogEntry {
  at: number;
  kind: TaskKind;
  words: number;
  /** Percent right on the first try. */
  score: number;
  slug?: string;
  part?: number;
}

type Course = Pick<Outline<OutlineLesson>, 'units'> & { language?: Language };
type Progress = Pick<AppState, 'srs' | 'lessons'>;

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const MIN_MINUTES = 10;
export const MAX_MINUTES = 90;
export const CHECKPOINT_SIZE = 20;
/** Part of a day kept for new lessons while there are words to review. */
const NEW_SHARE = 0.6;
/** A plan is worked out at most this far ahead. */
const MAX_DAYS = 1100;

// Rough guesses, until they are measured with real learners.
const REVIEW_MINUTES = 0.2;
const WRITING_MINUTES = 0.4;
const CHECKPOINT_MINUTES = 5;
const lessonMinutes = (words: number) => 5 + words;
/** Fewer words than this are not worth a checkpoint. */
const CHECKPOINT_WORDS = 8;

export const levelsOf = (course: Course) => [...new Set(course.units.map((u) => u.level))];

// ---- Days

export const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
export const parseDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
};
/** 0 is Monday. */
export const weekdayOf = (date: Date) => (date.getDay() + 6) % 7;
export const mondayOf = (date: Date) => addDays(date, -weekdayOf(date));
/** Calendar days from a to b. Rounded, because a day can have 23 or 25 hours. */
export const daysBetween = (a: Date, b: Date) => Math.round((addDays(b, 0).getTime() - addDays(a, 0).getTime()) / DAY_MS);
/** Cards due later today belong to today, so the plan doesn't change with the hour. */
export const endOfDay = (now: number) => addDays(new Date(now), 1).getTime() - 1;

// ---- Settings

export function defaultPlan(course: Course, progress: Progress, now: Date): StudyPlan {
  const levels = levelsOf(course);
  const next = lessonUpNext(course.units, progress);
  const level = course.units.find((u) => next && u.lessons.includes(next))?.level ?? levels[levels.length - 1];
  const plan: StudyPlan = {
    from: level,
    goal: level,
    date: dayKey(addDays(now, 90)),
    minutes: Array(7).fill(20),
    checkpointWeeks: 1,
    checkpointDay: 5,
    startedAt: dayKey(now),
  };
  // A date this pace reaches, with a week to spare.
  const { finish } = forecast(course, progress, plan, now);
  return finish ? { ...plan, date: dayKey(addDays(parseDay(finish), 7)) } : plan;
}

/** A saved plan, checked: it may come from another version of the app. */
export function readPlan(saved: unknown, course: Course): StudyPlan | null {
  const p = saved as Partial<StudyPlan> | null | undefined;
  const levels = levelsOf(course);
  const isDay = (d: unknown) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  if (!p || !levels.includes(p.from!) || !levels.includes(p.goal!) || !isDay(p.date) || !isDay(p.startedAt)) return null;
  if (!Array.isArray(p.minutes) || p.minutes.length !== 7 || !p.minutes.every((m) => Number.isFinite(m)) || !p.minutes.some((m) => m > 0)) return null;
  return {
    from: p.from!,
    goal: p.goal!,
    date: p.date!,
    startedAt: p.startedAt!,
    minutes: p.minutes.map((m) => (m > 0 ? Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, m)) : 0)),
    checkpointWeeks: p.checkpointWeeks ?? 1,
    checkpointDay: p.checkpointDay ?? 5,
  };
}

// ---- Log

/** Kept beside the lessons in AppState, one string per finished task, so it is saved, merged and synced like them. */
export const logId = (language: Language = 'zh') => `${language}:plan`;
/** The setting that holds each language's plan. */
export const PLAN_KEY = { zh: 'studyPlan', ko: 'koreanPlan' } as const;

export const logLine = (e: LogEntry) => [e.at, e.kind, e.words, Math.round(e.score), e.slug ?? '', e.part ?? ''].join('|');

export function readLog(lessons: AppState['lessons'], language?: Language): LogEntry[] {
  return (lessons[logId(language)]?.completedWordIds ?? [])
    .map((line): LogEntry => {
      const [at, kind, words, score, slug, part] = line.split('|');
      return { at: Number(at), kind: kind as TaskKind, words: Number(words), score: Number(score), slug: slug || undefined, part: Number(part) || undefined };
    })
    .filter((e) => e.at > 0 && ['lesson', 'review', 'writing', 'checkpoint'].includes(e.kind))
    .sort((a, b) => a.at - b.at);
}

const minutesOf = (e: Pick<LogEntry, 'kind' | 'words'>) =>
  e.kind === 'lesson' ? lessonMinutes(e.words) : e.kind === 'checkpoint' ? CHECKPOINT_MINUTES : e.words * (e.kind === 'review' ? REVIEW_MINUTES : WRITING_MINUTES);

// ---- Forecast

/** One sitting of new material: a part of a lesson, or a whole lesson where they aren't split. */
interface Step {
  lesson: OutlineLesson;
  part?: number;
  total?: number;
  words: number;
  /** The lesson's pattern card is made with its last part. */
  last: boolean;
  /** Box its words start in: parts test them, whole lessons leave them new. */
  box: number;
}

/** Everything the plan's levels teach, in order, a lesson left halfway first. */
function stepsOf(course: Course, progress: Progress, plan: StudyPlan) {
  const levels = levelsOf(course);
  const units = course.units.filter((u) => levels.indexOf(u.level) >= levels.indexOf(plan.from) && levels.indexOf(u.level) <= levels.indexOf(plan.goal));
  const left: Step[] = [];
  const count = { steps: 0, words: 0 };
  let doneWords = 0;
  for (const unit of units)
    for (const lesson of unit.lessons) {
      count.words += lesson.words;
      if (!SPLIT_LEVELS.has(unit.level)) {
        count.steps++;
        if (lesson.id in progress.srs) doneWords += lesson.words;
        else left.push({ lesson, words: lesson.words, last: true, box: 1 });
        continue;
      }
      const parts = lessonParts(lesson.words);
      const done = doneParts(progress, lesson.id, parts.length, lesson.ids);
      count.steps += parts.length;
      for (const part of parts) {
        const words = part.kind === 'words' ? part.to - part.from : 0;
        if (done.has(part.number)) doneWords += words;
        else left.push({ lesson, part: part.number, total: parts.length, words, last: part.number === parts.length && !lesson.ids, box: 2 });
      }
    }
  const next = lessonUpNext(units, progress);
  return {
    left: [...left.filter((s) => s.lesson === next), ...left.filter((s) => s.lesson !== next)],
    words: { done: doneWords, total: count.words },
    steps: { done: count.steps - left.length, total: count.steps },
  };
}

/** Review cards on a calendar: how many of each box fall due on each day. Late ones are carried to the next. */
class Deck {
  private due: number[][] = [];
  constructor(cards: Card[], today: Date) {
    for (const card of cards) this.add(Math.max(0, daysBetween(today, new Date(card.nextDue))), card.box, 1);
  }
  add(day: number, box: number, count: number) {
    (this.due[day] ??= Array(MAX_BOX + 1).fill(0))[Math.min(Math.max(box, 1), MAX_BOX)] += count;
  }
  countOn = (day: number) => (this.due[day] ?? []).reduce((a, b) => a + b, 0);
  /** Reviews `count` cards of a day, weakest first, each moving up a box. The rest wait until tomorrow. */
  review(day: number, count: number) {
    (this.due[day] ?? []).forEach((cards, box) => {
      const now = Math.min(cards, count);
      count -= now;
      const next = Math.min(box + 1, MAX_BOX);
      if (now) this.add(day + INTERVAL_DAYS[next - 1], next, now);
      if (cards > now) this.add(day + 1, box, cards - now);
    });
    delete this.due[day];
  }
}

/** Parts of the same lesson on one day are shown as one task. */
function addLesson(tasks: PlanTask[], step: Step) {
  const before = tasks[tasks.length - 1];
  const minutes = lessonMinutes(step.words);
  if (before?.lesson === step.lesson && before.parts && step.part === before.parts.last + 1) {
    before.parts = { ...before.parts, last: step.part };
    before.words += step.words;
    before.minutes += minutes;
  } else tasks.push({ kind: 'lesson', lesson: step.lesson, words: step.words, minutes, parts: step.part ? { first: step.part, last: step.part, total: step.total! } : undefined });
}

/**
 * Today and the days ahead. `writing` are the cards of characters learned in Vocabulary. Reviews are assumed to go
 * well: a missed word comes back sooner, and the plan is worked out again from the real cards every time it is shown.
 */
export function forecast(course: Course, progress: Progress, plan: StudyPlan, now: Date, writing: Record<string, Card> = {}): Forecast {
  const { left, words, steps } = stepsOf(course, progress, plan);
  const log = readLog(progress.lessons, course.language).filter((e) => dayKey(new Date(e.at)) === dayKey(now));
  const courseCards = Object.entries(progress.srs).filter(([id]) => id.startsWith(`${course.language ?? 'zh'}:`));
  const decks = [
    { kind: 'review' as const, each: REVIEW_MINUTES, deck: new Deck(courseCards.map(([, c]) => c), now) },
    { kind: 'writing' as const, each: WRITING_MINUTES, deck: new Deck(Object.values(writing), now) },
  ];
  const firstWeek = mondayOf(parseDay(plan.startedAt));
  const goalDay = daysBetween(now, parseDay(plan.date));

  const days: PlanDay[] = [];
  let learned = words.done;
  let finish: string | null = left.length ? null : dayKey(now);
  let at = 0;
  for (let d = 0; d < MAX_DAYS && (d <= goalDay || at < left.length); d++) {
    const date = addDays(now, d);
    const weekday = weekdayOf(date);
    const done = d === 0 ? log : [];
    const spent = (kinds: TaskKind[]) => done.filter((e) => kinds.includes(e.kind)).reduce((n, e) => n + minutesOf(e), 0);
    let budget = plan.minutes[weekday];
    const rest = budget === 0;
    const tasks: PlanTask[] = [];

    if (!rest) {
      const week = Math.floor(daysBetween(firstWeek, date) / 7);
      const checkpoint = plan.checkpointWeeks > 0 && weekday === plan.checkpointDay && week % plan.checkpointWeeks === 0 && learned >= CHECKPOINT_WORDS;
      if (checkpoint) budget -= CHECKPOINT_MINUTES;

      // Reviews first. They may take more than their share only once there is nothing new left to learn.
      const due = decks.map((x) => ({ ...x, count: x.deck.countOn(d) }));
      const wanted = due.reduce((n, x) => n + x.count * x.each, 0);
      const share = at < left.length ? budget * (1 - NEW_SHARE) : budget;
      const room = Math.max(0, Math.min(wanted, share - spent(['review', 'writing'])));
      for (const x of due) {
        const count = wanted ? Math.min(x.count, Math.ceil((x.count * room) / wanted)) : 0;
        if (count) tasks.push({ kind: x.kind, words: count, minutes: count * x.each });
        x.deck.review(d, count);
      }

      // The time that is left goes to new lessons: at least one step every study day, so the plan always moves.
      let time = budget - room - spent(['review', 'writing', 'lesson']);
      let first = !done.some((e) => e.kind === 'lesson');
      while (at < left.length && (first || time >= lessonMinutes(left[at].words) * 0.6)) {
        const step = left[at++];
        addLesson(tasks, step);
        time -= lessonMinutes(step.words);
        first = false;
        learned += step.words;
        decks[0].deck.add(d + 1, step.box, step.words + (step.last ? 1 : 0));
        if (at === left.length) finish = dayKey(date);
      }
      if (checkpoint && !done.some((e) => e.kind === 'checkpoint')) tasks.push({ kind: 'checkpoint', words: CHECKPOINT_SIZE, minutes: CHECKPOINT_MINUTES });
    } else for (const x of decks) x.deck.review(d, 0);

    days.push({ day: dayKey(date), tasks, rest, learned });
  }
  return { days, finish, words, steps };
}

/** How many more minutes each study day needs to finish in time: 0 when it already does, null when even the most isn't enough. */
export function extraMinutes(course: Course, progress: Progress, plan: StudyPlan, now: Date, writing?: Record<string, Card>): number | null {
  for (let extra = 0; extra <= MAX_MINUTES; extra += 5) {
    const minutes = plan.minutes.map((m) => (m ? Math.min(MAX_MINUTES, m + extra) : 0));
    const { finish } = forecast(course, progress, { ...plan, minutes }, now, writing);
    if (finish && finish <= plan.date) return extra;
    if (minutes.every((m) => m === 0 || m === MAX_MINUTES)) break;
  }
  return null;
}
