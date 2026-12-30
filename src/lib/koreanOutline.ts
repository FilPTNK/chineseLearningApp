import type { OutlineLesson } from './chineseCourse';
import type { Outline } from './course';
import { HANGUL_UNITS } from './hangul';
import { KOREAN_COURSE } from './koreanCourse';

/** The Hangul units on three stages: how many units each one holds, and the letter on its screen. */
const STAGES = [
  { title: 'First letters', summary: 'The basic vowels and consonants', screen: 'ㅏ', units: 4 },
  { title: 'More sounds', summary: 'Letters that grow out of the ones you know', screen: 'ㅋ', units: 4 },
  { title: 'Reading words', summary: 'Blocks, final consonants and real words', screen: '한', units: 5 },
];
/** The word on the screen of each unit of Part 1. */
const SCREENS: Record<string, string> = { hello: '안녕', things: '가방', 'my-day': '하루', time: '시간', food: '밥', plans: '여행' };

let from = 0;
const hangul = STAGES.map(({ units, ...stage }, i) => ({
  ...stage,
  slug: `hangul-${i + 1}`,
  level: 'Hangul',
  lessons: HANGUL_UNITS.slice(from, (from += units)).map(
    (unit): OutlineLesson => ({
      id: unit.id,
      slug: unit.slug,
      title: unit.title,
      pattern: unit.items.slice(0, 6).map((item) => item.text).join(' '),
      words: unit.items.length,
      ids: unit.items.map((item) => item.id),
    }),
  ),
}));

const units = [
  ...hangul,
  ...KOREAN_COURSE.units.map((u) => ({
    slug: u.slug,
    level: u.level,
    title: u.title,
    summary: u.summary,
    screen: SCREENS[u.slug],
    lessons: u.lessons.map(({ id, slug, title, pattern, words }): OutlineLesson => ({ id, slug, title, pattern, words: words.length })),
  })),
];

/** Everything to learn in Korean, letters first: what the roadmap, the home page and the study plan go through. */
export const KOREAN_OUTLINE = { language: 'ko' as const, path: '/ko/lessons', units, lessons: units.flatMap((u) => u.lessons) } satisfies Outline<OutlineLesson> & { language: 'ko' };
export const HANGUL_LEVEL = 'Hangul';
