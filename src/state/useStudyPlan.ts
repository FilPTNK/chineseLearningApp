import { useMemo } from 'react';
import { CHINESE_OUTLINE, type OutlineLesson } from '../lib/chineseCourse';
import type { Outline } from '../lib/course';
import { KOREAN_OUTLINE } from '../lib/koreanOutline';
import { writingCards, type Language } from '../lib/language';
import { extraMinutes, forecast, PLAN_KEY, readLog, readPlan } from '../lib/studyPlan';
import { levelOf } from '../lib/vocab';
import { useProgress } from './ProgressContext';

/** What each language's plan goes through. */
export const PLAN_COURSE: Record<Language, Outline<OutlineLesson> & { language: Language }> = { zh: { ...CHINESE_OUTLINE, language: 'zh' }, ko: KOREAN_OUTLINE };

/** Characters learned in the Dictionary that can still be practised: some words have left the lists. Korean has one deck for everything. */
export const plannedWriting = <T,>(srs: Record<string, T>, language: Language) =>
  language === 'zh' ? Object.fromEntries(Object.entries(writingCards(srs)).filter(([id]) => levelOf(id) !== undefined)) : {};

/** The learner's plan worked out from today, or null when there is none. */
export function useStudyPlan(language: Language) {
  const { state } = useProgress();
  const saved = state.settings[PLAN_KEY[language]];
  return useMemo(() => {
    const course = PLAN_COURSE[language];
    const plan = readPlan(saved, course);
    if (!plan) return null;
    const now = new Date();
    const writing = plannedWriting(state.srs, language);
    const view = forecast(course, state, plan, now, writing);
    const late = !view.finish || view.finish > plan.date;
    return { language, plan, now, ...view, late, extra: late ? extraMinutes(course, state, plan, now, writing) : 0, log: readLog(state.lessons, language) };
  }, [saved, state, language]);
}

export type StudyPlanView = NonNullable<ReturnType<typeof useStudyPlan>>;
