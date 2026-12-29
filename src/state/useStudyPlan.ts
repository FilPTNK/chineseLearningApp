import { useMemo } from 'react';
import { CHINESE_OUTLINE } from '../lib/chineseCourse';
import { writingCards } from '../lib/language';
import { extraMinutes, forecast, readLog, readPlan } from '../lib/studyPlan';
import { levelOf } from '../lib/vocab';
import { useProgress } from './ProgressContext';

/** Characters learned in Vocabulary that can still be practised: some words have left the lists. */
export const plannedWriting = <T,>(srs: Record<string, T>) => Object.fromEntries(Object.entries(writingCards(srs)).filter(([id]) => levelOf(id) !== undefined));

/** The learner's plan worked out from today, or null when there is none. */
export function useStudyPlan() {
  const { state } = useProgress();
  const saved = state.settings.studyPlan;
  return useMemo(() => {
    const plan = readPlan(saved, CHINESE_OUTLINE);
    if (!plan) return null;
    const now = new Date();
    const writing = plannedWriting(state.srs);
    const view = forecast(CHINESE_OUTLINE, state, plan, now, writing);
    const late = !view.finish || view.finish > plan.date;
    return { plan, now, ...view, late, extra: late ? extraMinutes(CHINESE_OUTLINE, state, plan, now, writing) : 0, log: readLog(state.lessons) };
  }, [saved, state]);
}

export type StudyPlanView = NonNullable<ReturnType<typeof useStudyPlan>>;
