import { t } from './i18n';
import course from '../data/korean-outline.json';
import type { OutlineLesson } from './chineseCourse';
import type { Outline } from './course';
import { HANGUL_UNITS } from './hangul';

/** The Hangul units on three stages: how many units each one holds, and the letter on its screen. */
const STAGES = [
  { title: t('First letters'), summary: t('The basic vowels and consonants'), screen: 'ㅏ', units: 4 },
  { title: t('More sounds'), summary: t('Letters that grow out of the ones you know'), screen: 'ㅋ', units: 4 },
  { title: t('Reading words'), summary: t('Blocks, final consonants and real words'), screen: '한', units: 5 },
];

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
  // Written by `npm run course`, so that the pages every learner opens don't carry the lessons themselves.
  ...course.map((u) => ({
    ...u,
    lessons: u.lessons.map(([slug, title, pattern, words]): OutlineLesson => ({
      id: `ko:lesson:${slug}`,
      slug: String(slug),
      title: String(title),
      pattern: String(pattern),
      words: Number(words),
    })),
  })),
];

/** Everything to learn in Korean, letters first: what the roadmap, the home page and the study plan go through. */
export const KOREAN_OUTLINE = { language: 'ko' as const, path: '/ko/lessons', units, lessons: units.flatMap((u) => u.lessons) } satisfies Outline<OutlineLesson> & { language: 'ko' };
export const HANGUL_LEVEL = 'Hangul';
