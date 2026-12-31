import topik1 from '../data/korean/topik1.txt?raw';
import topik2 from '../data/korean/topik2.txt?raw';
import topik3 from '../data/korean/topik3.txt?raw';
import topik4 from '../data/korean/topik4.txt?raw';
import topik5 from '../data/korean/topik5.txt?raw';
import topik6 from '../data/korean/topik6.txt?raw';
import { UNIT_1 } from '../data/korean/unit1';
import { UNIT_2 } from '../data/korean/unit2';
import { UNIT_3 } from '../data/korean/unit3';
import { UNIT_4 } from '../data/korean/unit4';
import { UNIT_5 } from '../data/korean/unit5';
import { UNIT_6 } from '../data/korean/unit6';
import { createCourse, type CourseUnit } from './course';
import { wordId } from './koreanLesson';
import { parseKorean } from './koreanSource';

/** The units numbered, each lesson with the syllables its words share with earlier ones: those are not taken apart again. */
function connect(units: CourseUnit[]): CourseUnit[] {
  let known = '';
  return units.map((unit, i) => ({
    ...unit,
    number: i + 1,
    lessons: unit.lessons.map((lesson) => {
      const before = known;
      known += lesson.words.map((w) => w.text).join('');
      return { ...lesson, known: before };
    }),
  }));
}

const textUnits = [topik1, topik2, topik3, topik4, topik5, topik6].flatMap(parseKorean);
/** The word on the stage screen of each unit that comes from a text file. */
export const TEXT_SCREENS = Object.fromEntries(textUnits.map((u) => [u.slug, u.screen]));
/** The levels of the course, after Hangul. */
/** The word on the screen of each unit; those from text files bring their own. */
const SCREENS: Record<string, string> = { hello: '안녕', things: '가방', 'my-day': '하루', time: '시간', food: '밥', plans: '여행', ...TEXT_SCREENS };
/** What `npm run course` writes to src/data/korean-outline.json. */
export const outlineFile = () =>
  KOREAN_COURSE.units.map((u) => ({
    slug: u.slug,
    level: u.level,
    title: u.title,
    summary: u.summary,
    screen: SCREENS[u.slug],
    lessons: u.lessons.map((l) => [l.slug, l.title, l.pattern, l.words.length]),
  }));

export const TOPIK_COURSE_LEVELS = [...new Set([UNIT_1, ...textUnits].map((u) => u.level))];

/** The course after the Hangul units, six lessons a unit. TOPIK 1 starts in the unit files and goes on in topik1.txt. */
export const KOREAN_COURSE = createCourse({
  language: 'ko',
  lang: 'ko',
  path: '/ko/lessons',
  reviewPath: '/ko/review',
  units: connect([UNIT_1, UNIT_2, UNIT_3, UNIT_4, UNIT_5, UNIT_6, ...textUnits]),
  wordId,
  wordByWord: true,
});
export const COURSE_UNITS = KOREAN_COURSE.units;
export const COURSE_LESSONS = KOREAN_COURSE.lessons;
export const COURSE_ITEMS = KOREAN_COURSE.items;

export const getCourseLesson = (slug: string) => COURSE_LESSONS.find((l) => l.slug === slug);
