import type { CourseLesson, Exercise, LessonHead, Outline } from './course';
import { showsWord } from './koreanWords';
import { isDue, newCard, review, type Card } from './srs';
import type { AppState, LessonProgress } from './storage';
import { addActivity } from './streak';

/**
 * Lessons of these levels are studied in 2 to 5 short parts instead of one long sitting. Every part teaches a few
 * of the new words, never more than three, and brings the earlier ones back. Other levels keep the single flow.
 */
export const SPLIT_LEVELS = new Set(['HSK 1', 'Hangul', 'Part 1']);

const WORDS_PER_PART = 3;
/** Lessons with few words still get this many parts, as long as each has a word to teach. */
const USUAL_PARTS = 3;

/**
 * - words:   radicals and new words, then questions. One part also has the grammar page, the last one the dialogue.
 * - unit, pattern, mix: unit reviews only. Words from the whole unit (half of them in each of two parts), the
 *   patterns, then everything together with the dialogue.
 */
export type PartKind = 'words' | 'unit' | 'pattern' | 'mix';

export interface LessonPart {
  /** 1-based, as learners see it. */
  number: number;
  kind: PartKind;
  /** The new words it teaches: lesson.words.slice(from, to). For unit parts, `from` is 0 or 1: which half. */
  from: number;
  to: number;
}

/** How many new words each part teaches, as evenly as they go. The first ones take the remainder. */
export function wordsPerPart(count: number): number[] {
  const parts = Math.max(Math.min(count, USUAL_PARTS), Math.ceil(count / WORDS_PER_PART));
  return Array.from({ length: parts }, (_, i) => Math.floor(count / parts) + (i < count % parts ? 1 : 0));
}

/** The parts of a lesson with this many new words. A lesson without new words is a unit review. */
export function lessonParts(wordCount: number): LessonPart[] {
  let at = 0;
  const parts: Omit<LessonPart, 'number'>[] = wordCount
    ? wordsPerPart(wordCount).map((size) => ({ kind: 'words', from: at, to: (at += size) }))
    : [
        { kind: 'unit', from: 0, to: 0 },
        { kind: 'unit', from: 1, to: 0 },
        { kind: 'pattern', from: 0, to: 0 },
        { kind: 'mix', from: 0, to: 0 },
      ];
  return parts.map((part, i) => ({ ...part, number: i + 1 }));
}

/** These lessons are about sounds, not about their words, so the explanation comes first. */
const SOUND_LESSONS = new Set(['tones', 'initials', 'finals', 'tone-changes']);

/**
 * The part with the grammar page, right after its new words: the last but one, so there is another round to use
 * it in. It moves to the last part when the pattern or most of the examples need words from there.
 */
export function grammarPart(lesson: CourseLesson): number {
  const parts = lessonParts(lesson.words.length);
  // Korean reviews teach a few words too, so they have the usual parts.
  const pattern = parts.find((p) => p.kind === 'pattern');
  if (pattern) return pattern.number;
  if (SOUND_LESSONS.has(lesson.slug)) return 1;
  const last = parts[parts.length - 1];
  const late = lesson.words.slice(last.from).map((w) => w.text);
  const needy = lesson.examples.filter((e) => (e.words ? e.words.some((w) => late.includes(w)) : late.some((w) => showsWord(e.text, w))));
  const waits = late.some((w) => lesson.pattern.includes(w)) || needy.length > lesson.examples.length / 2;
  return waits ? last.number : Math.max(1, last.number - 1);
}

/** The words of a lesson that come after this part. */
export const wordsAfter = (lesson: CourseLesson, part: LessonPart) => (part.kind === 'words' ? lesson.words.slice(part.to).map((w) => w.text) : []);

/** The written practice, spread evenly from the grammar part on. An exercise waits until all of its words are taught. */
export function practiceByPart(lesson: CourseLesson): Exercise[][] {
  const parts = lessonParts(lesson.words.length);
  const first = grammarPart(lesson);
  let left = [...lesson.practice];
  return parts.map((part) => {
    if (part.number < first) return [];
    const share = Math.ceil(left.length / (parts.length - part.number + 1));
    const now = left.filter((e) => canPractise(lesson, part, e)).slice(0, share);
    left = left.filter((e) => !now.includes(e));
    return now;
  });
}

/** Whether everything an exercise shows has been taught by the end of this part. */
export function canPractise(lesson: CourseLesson, part: LessonPart, exercise: Exercise): boolean {
  const shown = [...('options' in exercise ? exercise.options : []), 'text' in exercise ? exercise.text : '', 'question' in exercise ? exercise.question : '', 'verb' in exercise ? exercise.verb : ''].join(' ');
  return !wordsAfter(lesson, part).some((w) => showsWord(shown, w));
}

/**
 * Kept next to the lesson's word ids in `completedWordIds`, so parts are saved, merged and synced like them. It
 * says how many parts there were: marks from another way of splitting the lesson (or the first, `part:1`) don't count.
 */
export const partMark = (part: number, partCount: number) => `part:${part}/${partCount}`;

type Progress = Pick<AppState, 'srs' | 'lessons'>;

/**
 * Which parts are done, by number. A lesson finished before it had parts has its card, so all of them are. Hangul units
 * give the ids of their letters instead: there a part is done once each of its letters has a card.
 */
export function doneParts({ srs, lessons }: Progress, lessonId: string, partCount: number, ids?: string[]): Set<number> {
  if (ids) return new Set(lessonParts(ids.length).filter((p) => ids.slice(p.from, p.to).every((id) => id in srs)).map((p) => p.number));
  const all = Array.from({ length: partCount }, (_, i) => i + 1);
  const marks = new Set(lessons[lessonId]?.completedWordIds);
  return new Set(all.filter((n) => lessonId in srs || marks.has(partMark(n, partCount))));
}

/** A lesson in the outline knows only how many words it has; a loaded lesson has the words themselves. */
type AnyLesson = LessonHead & { words?: number | unknown[]; ids?: string[] };
const wordCount = ({ words = 0 }: AnyLesson) => (typeof words === 'number' ? words : words.length);

/** How far a lesson is, or undefined when its level isn't split into parts. */
export function partProgress(progress: Progress, level: string, lesson: AnyLesson): { done: number; total: number } | undefined {
  if (!SPLIT_LEVELS.has(level)) return undefined;
  const total = lessonParts(wordCount(lesson)).length;
  return { done: doneParts(progress, lesson.id, total, lesson.ids).size, total };
}

/** Among `units`, the lesson to go on with: one that was left halfway, else the first one not done. */
export function lessonUpNext<L extends LessonHead>(units: Outline<L>['units'], progress: Progress): L | undefined {
  const left = units.flatMap((unit) =>
    unit.lessons.flatMap((lesson) => {
      const parts = partProgress(progress, unit.level, lesson);
      const done = parts ? parts.done === parts.total : lesson.id in progress.srs;
      return done ? [] : [{ lesson, started: Boolean(parts?.done) }];
    }),
  );
  return (left.find((l) => l.started) ?? left[0])?.lesson;
}

/** A card due within this time counts as due inside a lesson, so 8 pm today and 1 pm tomorrow are a day apart. */
export const CREDIT_GRACE_MS = 8 * 60 * 60 * 1000;

/** Grades a card from a lesson. Being right early changes nothing, so five parts in a row don't age a word. */
export function reviewInLesson(card: Card | undefined, passed: boolean, now: number): Card {
  if (!card) return review(newCard(now), passed, now);
  if (passed && !isDue(card, now + CREDIT_GRACE_MS)) return card;
  return review(card, passed, now);
}

/** Share of sentence questions to get right for the pattern card to start in box 2. */
const PATTERN_PASS = 0.75;

export interface PartResult {
  lessonId: string;
  part: number;
  partCount: number;
  /** Words this part teaches. Only these can get a new card. */
  newWordIds: string[];
  /** One grade per card. */
  results: { id: string; passed: boolean }[];
  sentences: { right: number; total: number };
  /** Hangul units: only the cards are saved. They have no pattern, and their cards say which parts are done. */
  cardsOnly?: boolean;
}

/** Saves a finished part: its mark, its words, their cards, and the pattern card once every part is done. */
export function applyPart(state: AppState, { lessonId, part, partCount, newWordIds, results, sentences, cardsOnly }: PartResult, now: number): AppState {
  const srs = { ...state.srs };
  let changed = 0;
  const grade = (id: string, passed: boolean) => {
    const card = reviewInLesson(srs[id], passed, now);
    if (card === srs[id]) return;
    srs[id] = card;
    changed++;
  };
  for (const { id, passed } of results) if (srs[id] || newWordIds.includes(id)) grade(id, passed);

  const completed = new Set([...(state.lessons[lessonId]?.completedWordIds ?? []), ...newWordIds, ...(cardsOnly ? [] : [partMark(part, partCount)])]);
  const lessons: Record<string, LessonProgress> = { ...state.lessons, [lessonId]: { completedWordIds: [...completed] } };
  if (!cardsOnly && !srs[lessonId] && doneParts({ srs, lessons }, lessonId, partCount).size === partCount) {
    grade(lessonId, sentences.total > 0 && sentences.right / sentences.total >= PATTERN_PASS);
    completed.add(lessonId);
    lessons[lessonId] = { completedWordIds: [...completed] };
  }
  return { ...state, srs, lessons, activity: addActivity(state.activity, new Date(now), changed + 1) };
}

/** Radicals and words of a part, in the order they are taught. */
export const cardsOf = (lesson: CourseLesson, from = 0, to = lesson.words.length) =>
  lesson.words.slice(from, to).flatMap((_, i) => {
    const word = from + i;
    const radicals = (lesson.radicals ?? []).filter((r) => r.before === word);
    return [...radicals.map((r) => ({ word, radical: r.radical })), { word, radical: null }];
  });
