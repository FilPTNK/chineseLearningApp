import { Link, Navigate } from 'react-router-dom';
import { locale, t } from '../lib/i18n';
import { Icon } from '../components/Icon';
import { minutesLabel, PlanTasks, shortDay, totalMinutes } from '../components/PlanTasks';
import { dayKey } from '../lib/streak';
import { addDays, daysBetween, mondayOf, parseDay, percentDone, WEEKDAYS } from '../lib/studyPlan';
import type { Language } from '../lib/language';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { useStudyPlan, type StudyPlanView } from '../state/useStudyPlan';

const settingsOf = (language: Language) => `/${language}/plan/settings`;
export const goalName = ({ from, goal }: { from: string; goal: string }) => (from === goal ? goal : `${from} to ${goal.replace('HSK ', '')}`);

/** The study plan, one week at a time, with today and the goal beside it. */
export default function StudyPlanPage({ language }: { language: Language }) {
  const view = useStudyPlan(language);
  if (!view) return <Navigate to={settingsOf(language)} replace />;
  return (
    <section className="page plan">
      <header className="plan__head">
        <h1>{t('Study plan')}</h1>
        <Link to={settingsOf(language)} className="btn">
          <Icon name="gear" />
          {t('Study plan settings')}
        </Link>
      </header>
      <div className="plan__grid">
        <aside className="plan__side">
          <GoalStatus view={view} />
          <Today view={view} />
        </aside>
        <Week view={view} />
      </div>
    </section>
  );
}

/** The seven days of the week. All of them can be opened; the next week appears when this one is finished. */
function Week({ view: { language, plan, week, days, now } }: { view: StudyPlanView }) {
  const today = dayKey(now);
  const start = parseDay(week.start);
  const percent = percentDone(days.flatMap((d) => d.done), days.flatMap((d) => d.tasks));
  return (
    <section className="plan__weeks" aria-labelledby="plan-week">
      <div className="plan-week__head">
        <h2 id="plan-week">
          {t('Week {0} · {1} – {2}', week.number, shortDay(start), shortDay(addDays(start, 6)))}
        </h2>
        <span className="muted small">{percent}{t('% done')}</span>
      </div>
      <p className="muted small plan-week__hint">
        {week.pace > 1 && t('You are studying ahead, so each day holds more. ')}
        {t('Study any day early if you like. Your next week appears when this one is finished.')}
      </p>
      <ol className="plan-days">
        {days.map(({ day, rest, done, tasks }) => (
          <li key={day} className={`card plan-day${day === today ? ' is-today' : ''}${day < today && !tasks.length ? ' is-past' : ''}`} aria-current={day === today ? 'date' : undefined}>
            <h3>
              {parseDay(day).toLocaleDateString(locale(), { weekday: 'short', month: 'short', day: 'numeric' })}
              {day === today && <span className="pill">{t('Today')}</span>}
            </h3>
            {day === plan.date && (
              <p className="plan-day__goal">
                <Icon name="target" />
                {t('{0} goal day', goalName(plan))}
              </p>
            )}
            {done.length || tasks.length ? <PlanTasks language={language} done={done} tasks={tasks} /> : <p className="plan-day__none">{rest ? t('Rest day') : t('Nothing planned')}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Days left, how much of the levels is done, and whether the date will be met. */
function GoalStatus({ view: { language, plan, now, finish, steps, words, late, extra } }: { view: StudyPlanView }) {
  const left = daysBetween(now, parseDay(plan.date));
  const percent = steps.total ? Math.round((steps.done / steps.total) * 100) : 100;
  const complete = steps.done === steps.total;
  return (
    <article className="card plan-goal">
      <p className="eyebrow">{goalName(plan)}</p>
      <p className="plan-goal__days">
        <b>{Math.max(0, left)}</b>{' '}{t('{0} left until {1}', left === 1 ? t('day') : t('days'), shortDay(parseDay(plan.date)))}
      </p>
      <span className="progress" role="progressbar" aria-label={t('Lessons in this plan')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <span className="progress__bar" style={{ width: `${percent}%` }} />
      </span>
      <p className="muted small">
        {percent}{t('% done · {0} of {1} {2} taught', words.done, words.total, language === 'ko' ? t('letters and words') : t('words'))}
      </p>
      {complete ? (
        <p>{t('Every lesson in this plan is done. Reviews keep the words fresh.')}</p>
      ) : left < 0 ? (
        <p>
          {t('Your goal date passed.')}{' '}<Link to={settingsOf(language)}>{t('Choose your next one')}</Link>
        </p>
      ) : late ? (
        <p>
          {finish ? t('At this pace the last lesson lands on {0}. ', shortDay(parseDay(finish))) : t('At this pace the date is out of reach. ')}
          <Link to={settingsOf(language)}>{extra ? t('Add about {0} min a day', extra) : t('Choose a later date')}</Link>
        </p>
      ) : (
        <p className="plan-goal__ok">
          <Icon name="check" />
          {t('On track: last lesson on {0}', shortDay(parseDay(finish!)))}
        </p>
      )}
    </article>
  );
}

/** What to do now, with the week's streak on top. */
function Today({ view: { language, now, today } }: { view: StudyPlanView }) {
  const { streak } = useGame();
  const { state } = useProgress();
  const { tasks, done, rest } = today;
  const monday = mondayOf(now);
  const percent = percentDone(done, tasks);
  return (
    <article className="card plan-today">
      <p className="plan-streak__title">{streak.current}{t('-day streak')}</p>
      <ol className="plan-streak">
        {WEEKDAYS.map((weekday, i) => {
          const studied = state.activity[dayKey(addDays(monday, i))] > 0;
          return (
            <li key={weekday} className={studied ? 'is-done' : ''}>
              <span aria-hidden="true">{studied && <Icon name="check" />}</span>
              <abbr title={weekday}>{weekday.slice(0, 3)}</abbr>
              {studied && <span className="visually-hidden">{t('studied')}</span>}
            </li>
          );
        })}
      </ol>
      <div className="plan-today__head">
        <h2>{t('Today')}</h2>
        {tasks.length > 0 && <span className="muted small">{t('~{0} left', minutesLabel(totalMinutes(tasks)))}</span>}
      </div>
      <span className="progress" role="progressbar" aria-label={t('Today’s tasks')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <span className="progress__bar" style={{ width: `${percent}%` }} />
      </span>
      {done.length > 0 && !tasks.length && <p className="plan-goal__ok">{t('Done for today. You can start on the days ahead.')}</p>}
      {done.length || tasks.length ? <PlanTasks language={language} done={done} tasks={tasks} /> : <p className="plan-day__none">{rest ? t('Rest day') : t('Nothing due today')}</p>}
    </article>
  );
}
