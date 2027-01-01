import { useDeferredValue, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { t } from '../lib/i18n';
import { ColumnChart } from '../components/Charts';
import { minutesLabel, shortDay } from '../components/PlanTasks';
import type { Language } from '../lib/language';
import { dayKey } from '../lib/streak';
import { changePlan } from '../lib/studyWeek';
import { addDays, defaultPlan, extraMinutes, forecast, levelsOf, MAX_MINUTES, MIN_MINUTES, parseDay, PLAN_KEY, readPlan, WEEKDAYS, type StudyPlan } from '../lib/studyPlan';
import { useProgress } from '../state/ProgressContext';
import { PLAN_COURSE, plannedWriting } from '../state/useStudyPlan';

const CHECKPOINTS: [weeks: number, label: string][] = [
  [0, t('Never')],
  [4, t('Every 4 weeks')],
  [2, t('Every 2 weeks')],
  [1, t('Every week')],
];

/** Makes or changes the study plan. Beside the form, what the plan leads to, worked out again with every change. */
export default function StudyPlanSettingsPage({ language }: { language: Language }) {
  const course = PLAN_COURSE[language];
  const LEVELS = useMemo(() => levelsOf(course), [course]);
  const key = PLAN_KEY[language];
  const { state, updateSettings } = useProgress();
  const navigate = useNavigate();
  const [now] = useState(() => new Date());
  const saved = useMemo(() => readPlan(state.settings[key], course), [state.settings, key, course]);
  const [draft, setDraft] = useState<StudyPlan>(() => saved ?? defaultPlan(course, state, now));
  const set = (patch: Partial<StudyPlan>) => setDraft((d) => ({ ...d, ...patch }));
  const [confirming, setConfirming] = useState<'restart' | 'stop' | null>(null);

  const studyDays = draft.minutes.flatMap((m, i) => (m ? [i] : []));
  const tomorrow = dayKey(addDays(now, 1));
  const problem = !studyDays.length ? t('Choose at least one study day.') : !draft.date || draft.date < tomorrow ? t('Choose a goal date after today.') : null;

  const outlook = useOutlook(draft, !problem, now, language);

  const setMinutes = (day: number, minutes: number) => {
    const next = draft.minutes.map((m, i) => (i === day ? minutes : m));
    // The checkpoint moves off a day that is no longer studied.
    const checkpointDay = next[draft.checkpointDay] ? draft.checkpointDay : Math.max(0, next.map((m) => m > 0).lastIndexOf(true));
    set({ minutes: next, checkpointDay });
  };
  const usual = Math.max(...draft.minutes) || 20;
  const save = (plan: StudyPlan) => {
    updateSettings({ [key]: plan });
    navigate(`/${language}/plan`);
  };

  return (
    <section className="page plan plan-settings">
      <form
        className="plan-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!problem) save(changePlan(course, state, saved, draft, now, plannedWriting(state.srs, language)));
        }}
      >
        <h1>{saved ? t('Study plan settings') : t('Make your study plan')}</h1>
        <p className="muted">{t('Pick a goal and the time you have. You get one week at a time. Finish it early and the next one holds more.')}{saved && t(' Changing your levels, time or checkpoints makes this week again from today.')}</p>

        <div className="plan-form__pair">
          <fieldset className="field">
            <legend>{t('Goal')}</legend>
            <label className="plan-form__select">
              {t('From')}
              <select value={draft.from} onChange={(e) => set({ from: e.target.value, goal: LEVELS.indexOf(draft.goal) < LEVELS.indexOf(e.target.value) ? e.target.value : draft.goal })}>
                {LEVELS.map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="plan-form__select">
              {t('To the end of')}
              <select value={draft.goal} onChange={(e) => set({ goal: e.target.value })}>
                {LEVELS.slice(LEVELS.indexOf(draft.from)).map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </label>
          </fieldset>
          <fieldset className="field">
            <legend>{t('Goal date')}</legend>
            <input type="date" className="plan-form__date" aria-label={t('Goal date')} min={tomorrow} max={dayKey(addDays(now, 1095))} value={draft.date} onChange={(e) => set({ date: e.target.value })} />
            <p className="hint">{t('Your exam, or the day you want to be done.')}</p>
          </fieldset>
        </div>

        <fieldset className="field">
          <legend>{t('Intensity')}</legend>
          <p className="hint">{t('Choose your study days and the time for each one.')}</p>
          <label className="checkbox">
            <input type="checkbox" checked={studyDays.length === 7} onChange={(e) => set({ minutes: draft.minutes.map((m) => (e.target.checked ? m || usual : m)) })} disabled={studyDays.length === 7} />
            {t('Every day')}
          </label>
          {WEEKDAYS.map((name, i) => (
            <div key={name} className="plan-form__day">
              <label className="checkbox">
                <input type="checkbox" checked={draft.minutes[i] > 0} onChange={(e) => setMinutes(i, e.target.checked ? usual : 0)} />
                {name}
              </label>
              <span className="muted">{draft.minutes[i] ? minutesLabel(draft.minutes[i]) : t('Rest day')}</span>
              <input
                type="range"
                min={MIN_MINUTES}
                max={MAX_MINUTES}
                step={5}
                value={draft.minutes[i] || MIN_MINUTES}
                disabled={!draft.minutes[i]}
                aria-label={t('Minutes on {0}', name)}
                aria-valuetext={minutesLabel(draft.minutes[i])}
                onChange={(e) => setMinutes(i, Number(e.target.value))}
              />
            </div>
          ))}
        </fieldset>

        <fieldset className="field">
          <legend>{t('Checkpoints')}</legend>
          <p className="hint">{t('A mixed quiz on everything learned so far. Being right early doesn’t delay a review; a miss brings the word back.')}</p>
          <div className="plan-form__choices" role="radiogroup" aria-label={t('How often')}>
            {CHECKPOINTS.map(([weeks, label]) => (
              <label key={weeks} className="checkbox">
                <input type="radio" name="checkpoint-weeks" checked={draft.checkpointWeeks === weeks} onChange={() => set({ checkpointWeeks: weeks })} />
                {label}
              </label>
            ))}
          </div>
          {draft.checkpointWeeks > 0 && studyDays.length > 0 && (
            <label className="plan-form__select">
              {t('Preferred day')}
              <select value={draft.checkpointDay} onChange={(e) => set({ checkpointDay: Number(e.target.value) })}>
                {studyDays.map((i) => (
                  <option key={i} value={i}>
                    {WEEKDAYS[i]}
                  </option>
                ))}
              </select>
            </label>
          )}
        </fieldset>

        {saved && (
          <fieldset className="field">
            <legend>{t('Reset study plan')}</legend>
            <p className="hint">{t('Fell behind? Start again from today. What you learned and your reviews stay as they are.')}</p>
            {confirming ? (
              <div className="button-row">
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    if (confirming === 'restart') save({ ...saved, startedAt: dayKey(now), week: undefined });
                    else {
                      updateSettings({ [key]: undefined });
                      navigate(`/${language}`);
                    }
                  }}
                >
                  {confirming === 'restart' ? t('Yes, start again from today') : t('Yes, remove the plan')}
                </button>
                <button type="button" className="btn" onClick={() => setConfirming(null)}>
                  {t('Cancel')}
                </button>
              </div>
            ) : (
              <div className="button-row">
                <button type="button" className="btn" onClick={() => setConfirming('restart')}>
                  {t('Reset study plan')}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setConfirming('stop')}>
                  {t('Remove plan')}
                </button>
              </div>
            )}
          </fieldset>
        )}

        <div className="plan-form__save">
          {problem && <p role="alert">{problem}</p>}
          {/* Where the outlook is far below the form, its verdict is repeated here. */}
          {outlook && (
            <p className={`plan-form__verdict ${outlook.extra === 0 ? 'plan-goal__ok' : 'plan-outlook__late'}`} aria-hidden="true">
              {outlook.verdict}
            </p>
          )}
          <Link to={saved ? `/${language}/plan` : `/${language}`} className="btn btn-ghost">
            {t('Back')}
          </Link>
          <button type="submit" className="btn btn-primary" disabled={Boolean(problem)}>
            {saved ? t('Save study plan settings') : t('Create my plan')}
          </button>
        </div>
      </form>
      <Outlook result={outlook} />
    </section>
  );
}

/** What a plan leads to, or null while it isn't one yet. */
function useOutlook(draft: StudyPlan, valid: boolean, now: Date, language: Language) {
  const { state } = useProgress();
  const plan = useDeferredValue(draft);
  return useMemo(() => {
    if (!valid || !plan.date) return null;
    const course = PLAN_COURSE[language];
    const writing = plannedWriting(state.srs, language);
    const extra = extraMinutes(course, state, plan, now, writing);
    const date = shortDay(parseDay(plan.date));
    const verdict =
      extra === 0
        ? t('On track for {0}.', date)
        : extra
          ? t('Too slow for {0}. Add about {1} min to each study day.', date, extra)
          : t('{0} is too soon, even at {1} min a day. Choose a later date.', date, MAX_MINUTES);
    return { plan, ...forecast(course, state, plan, now, writing), extra, verdict };
  }, [plan, valid, state, now, language]);
}

function Outlook({ result }: { result: ReturnType<typeof useOutlook> }) {
  if (!result) {
    return (
      <aside className="card plan-outlook">
        <h2>{t('Where this leads')}</h2>
        <p className="muted">{t('Pick a goal date after today and at least one study day to see it.')}</p>
      </aside>
    );
  }
  const { plan, days, finish, words, extra, verdict } = result;
  const week = plan.minutes.reduce((a, b) => a + b, 0);
  const teaching = days.filter((d) => finish === null || d.day <= finish);
  const perWeek = Math.round(((words.total - words.done) / Math.max(7, teaching.length)) * 7);
  // About 13 columns, whatever the length of the plan.
  const every = Math.max(1, Math.ceil(days.length / 7 / 13)) * 7;
  const columns = days.filter((_, i) => i % every === every - 1 || i === days.length - 1);
  const labelEvery = Math.ceil(columns.length / 4);
  return (
    <aside className="card plan-outlook" aria-label={t('Where this plan leads')}>
      <h2>{t('Where this leads')}</h2>
      <p className={extra === 0 ? 'plan-goal__ok' : 'plan-outlook__late'} role="status">
        {verdict}
      </p>
      <dl className="plan-outlook__numbers">
        <div>
          <dt>{t('Last lesson')}</dt>
          <dd>{finish ? shortDay(parseDay(finish)) : t('3+ years')}</dd>
        </div>
        <div>
          <dt>{t('Study time')}</dt>
          <dd>
            {minutesLabel(week)}
            <small>{t(' / week')}</small>
          </dd>
        </div>
        <div>
          <dt>{t('New words')}</dt>
          <dd>
            {perWeek}
            <small>{t(' / week')}</small>
          </dd>
        </div>
      </dl>
      <h3>{t('Words taught by date')}</h3>
      <ColumnChart
        data={columns.map((d, i) => ({ key: d.day, label: shortDay(parseDay(d.day)), value: d.learned, axisLabel: i % labelEvery === 0 ? shortDay(parseDay(d.day)) : undefined }))}
        unit="words"
        goal={{ value: words.total, label: t('All {0}', words.total) }}
        ariaLabel={t('Words taught over time, up to {0}', words.total)}
      />
    </aside>
  );
}
