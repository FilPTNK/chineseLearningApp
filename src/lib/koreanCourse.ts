import { UNIT_1 } from '../data/korean/unit1';
import { UNIT_2 } from '../data/korean/unit2';
import { UNIT_3 } from '../data/korean/unit3';
import { UNIT_4 } from '../data/korean/unit4';
import { UNIT_5 } from '../data/korean/unit5';
import { UNIT_6 } from '../data/korean/unit6';
import { createCourse, type CourseUnit } from './course';
import { wordId } from './koreanLesson';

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

/** Part 1 of the beginner course (A1): six units of six lessons, after the Hangul units. */
export const KOREAN_COURSE = createCourse({
  language: 'ko',
  lang: 'ko',
  path: '/ko/lessons',
  reviewPath: '/ko/review',
  units: connect([UNIT_1, UNIT_2, UNIT_3, UNIT_4, UNIT_5, UNIT_6]),
  wordId,
  wordByWord: true,
});
export const COURSE_UNITS = KOREAN_COURSE.units;
export const COURSE_LESSONS = KOREAN_COURSE.lessons;
export const COURSE_ITEMS = KOREAN_COURSE.items;

export const getCourseLesson = (slug: string) => COURSE_LESSONS.find((l) => l.slug === slug);
