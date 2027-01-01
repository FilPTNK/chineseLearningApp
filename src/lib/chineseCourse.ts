import outline from '../data/chinese-outline.json';
import type { CharNote } from '../data/chinese/characters';
import type { WordNote } from '../data/chinese/words';
import { createCourse, type Course, type CourseUnit, type LessonHead, type Outline } from './course';
import { getTeachIn } from './teachIn';
import { registerNotes } from './wordScenes';

/**
 * The Chinese course as the app uses it. It is too big to load at once, so the outline (titles only) comes
 * with the app and each unit is a file of its own in public/course/. scripts/build-course.mjs writes both
 * from src/data/chinese/.
 */
const lessonId = (slug: string) => `zh:lesson:${slug}`;
const wordId = (text: string) => `zh:${text}`;

export interface OutlineLesson extends LessonHead {
  /** How many words it teaches. */
  words: number;
  /** Hangul units: the review cards of their letters, which tell what is done. */
  ids?: string[];
}

/** What scripts/build-course.mjs writes: [slug, title, pattern, number of words] for each lesson. */
export interface OutlineFile {
  slug: string;
  level: string;
  title: string;
  summary: string;
  lessons: [slug: string, title: string, pattern: string, words: number][];
}
export interface UnitFile {
  unit: CourseUnit;
  characters: Record<string, CharNote>;
  words: Record<string, WordNote>;
}

const units = (outline as unknown as OutlineFile[]).map((u, i) => ({
  ...u,
  number: i + 1,
  lessons: u.lessons.map(([slug, title, pattern, words]): OutlineLesson => ({ id: lessonId(slug), slug, title, pattern, words })),
}));

export const CHINESE_OUTLINE: Outline<OutlineLesson> & { reviewPath: string } = {
  path: '/zh/lessons',
  reviewPath: '/zh/review',
  units,
  lessons: units.flatMap((u) => u.lessons),
};

/** The unit a lesson belongs to, or undefined for an unknown slug. */
export const unitNumberOf = (slug: string) => units.find((u) => u.lessons.some((l) => l.slug === slug))?.number;

const files = new Map<string, Promise<unknown>>();
function load<T>(name: string): Promise<T> {
  let file = files.get(name);
  if (!file) {
    file = fetch(`${import.meta.env.BASE_URL}course/${name}.json`).then((response) => {
      if (!response.ok) throw new Error(`Could not load ${name}`);
      return response.json();
    });
    // A failed download is tried again next time.
    file.catch(() => files.delete(name));
    files.set(name, file);
  }
  return file as Promise<T>;
}

/** The unit with its words' meanings in Vietnamese. */
const inVietnamese = ({ unit, words }: UnitFile): CourseUnit => ({
  ...unit,
  lessons: unit.lessons.map((lesson) => ({
    ...lesson,
    words: lesson.words.map((w) => (words[w.text]?.vi ? { ...w, en: words[w.text].vi, also: w.en } : w)),
  })),
});

/** A course with only the given units, ready for lessons and quizzes. */
export async function loadUnits(numbers: number[]): Promise<Course> {
  const loaded = await Promise.all([...new Set(numbers)].sort((a, b) => a - b).map((n) => load<UnitFile>(`u${n}`)));
  loaded.forEach(registerNotes);
  return createCourse({
    language: 'zh',
    lang: 'zh-Hans',
    path: CHINESE_OUTLINE.path,
    reviewPath: CHINESE_OUTLINE.reviewPath,
    units: loaded.map((l) => (getTeachIn() === 'vi' ? inVietnamese(l) : l.unit)),
    wordId,
    wordByWord: true,
    after: (lesson) => {
      const all = CHINESE_OUTLINE.lessons;
      return all[all.findIndex((l) => l.slug === lesson.slug) + 1];
    },
  });
}

/** Loads the units that teach these review cards, and any others asked for. */
export async function loadCards(ids: string[], units: number[] = []): Promise<Course> {
  const words = await load<Record<string, number>>('words');
  const numbers = ids.map((id) => (id.startsWith('zh:lesson:') ? unitNumberOf(id.slice('zh:lesson:'.length)) : words[id.slice('zh:'.length)]));
  return loadUnits([...units, ...numbers.filter((n) => n !== undefined)]);
}
