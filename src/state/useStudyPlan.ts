import { useEffect, useMemo } from 'react';
import { CHINESE_OUTLINE, type OutlineLesson } from '../lib/chineseCourse';
import type { Outline } from '../lib/course';
import { KOREAN_OUTLINE } from '../lib/koreanOutline';
import { writingCards, type Language } from '../lib/language';
import { extraMinutes, forecast, PLAN_KEY, readPlan } from '../lib/studyPlan';
import { currentWeek, todayOf, weekDays } from '../lib/studyWeek';
import { levelOf } from '../lib/vocab';
import { useProgress } from './ProgressContext';

/** What each language's plan goes through. */
export const PLAN_COURSE: Record<Language, Outline<OutlineLesson> & { language: Language }> = { zh: { ...CHINESE_OUTLINE, language: 'zh' }, ko: KOREAN_OUTLINE };

/** Characters learned in the Dictionary that can still be practised: some words have left the lists. Korean has one deck for everything. */
export const plannedWriting = <T,>(srs: Record<string, T>, language: Language) =>
  language === 'zh' ? Object.fromEntries(Object.entries(writingCards(srs)).filter(([id]) => levelOf(id) !== undefined)) : {};

/** The learner's week and where the plan leads, or null when there is none. Once a week is finished, the next one is made and saved. */
export function useStudyPlan(language: Language) {
  const { state, updateSettings } = useProgress();
  const saved = state.settings[PLAN_KEY[language]];
  const view = useMemo(() => {
    const course = PLAN_COURSE[language];
    const stored = readPlan(saved, course);
    if (!stored) return null;
    const now = new Date();
    const writing = plannedWriting(state.srs, language);
    const week = currentWeek(course, state, stored, now, writing);
    const plan = { ...stored, week };
    const view = forecast(course, state, plan, now, writing);
    const due = view.days[0]?.tasks.filter((t) => t.kind === 'review' || t.kind === 'writing') ?? [];
    const days = weekDays(course, state, plan, week, now, due);
    const late = !view.finish || view.finish > plan.date;
    return { language, plan, week, isNew: week !== stored.week, now, ...view, days, today: todayOf(course, state, week, days, now, due), late, extra: late ? extraMinutes(course, state, plan, now, writing) : 0 };
  }, [saved, state, language]);
  useEffect(() => {
    if (view?.isNew) updateSettings({ [PLAN_KEY[language]]: view.plan });
  }, [view, language, updateSettings]);
  return view;
}

export type StudyPlanView = NonNullable<ReturnType<typeof useStudyPlan>>;
