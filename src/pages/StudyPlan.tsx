import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { doneOn, minutesLabel, PlanTasks, shortDay, totalMinutes } from '../components/PlanTasks';
import { currentStreak, dayKey } from '../lib/streak';
import { addDays, daysBetween, mondayOf, parseDay, WEEKDAYS, type PlanDay } from '../lib/studyPlan';
import type { Language } from '../lib/language';
import { useProgress } from '../state/ProgressContext';
import { useStudyPlan, type StudyPlanView } from '../state/useStudyPlan';

const settingsOf = (language: Language) => `/${language}/plan/settings`;
const WEEKS = 3;

export const goalName = ({ from, goal }: { from: string; goal: string }) => (from === goal ? goal : `${from} to ${goal.replace('HSK ', '')}`);

/** The study plan as a calendar: a card for each day, week by week, with today and the goal beside it. */
export default function StudyPlanPage({ language }: { language: Language }) {
  const view = useStudyPlan(language);
  const [ahead, setAhead] = useState(WEEKS);
  const [past, setPast] = useState(false);
  if (!view) return <Navigate to={settingsOf(language)} replace />;

  const { plan, now, days } = view;
  const today = dayKey(now);
  const byDay = new Map(days.map((d) => [d.day, d]));
  const thisMonday = mondayOf(now);
  const started = parseDay(plan.startedAt);
  const pastWeeks = Math.max(0, daysBetween(mondayOf(started), thisMonday) / 7);
  const allAhead = Math.floor(daysBetween(thisMonday, parseDay(days[days.length - 1].day)) / 7) + 1;
  const first = past ? -pastWeeks : 0;
  const weeks = Array.from({ length: Math.min(ahead, allAhead) - first }, (_, i) => addDays(thisMonday, (first + i) * 7));

  return (
    <section className="page plan">
      <header className="plan__head">
        <h1>Study plan</h1>
        <Link to={settingsOf(language)} className="btn">
          <Icon name="gear" />
          Study plan settings
        </Link>
      </header>
      <div className="plan__grid">
        <aside className="plan__side">
          <GoalStatus view={view} />
          <DayPicker view={view} />
        </aside>
        <div className="plan__weeks">
          {!past && pastWeeks > 0 && (
            <button className="btn" onClick={() => setPast(true)}>
              Show earlier weeks
            </button>
          )}
          {weeks.map((monday) => (
            <section key={dayKey(monday)} aria-label={`Week of ${shortDay(monday)}`}>
              <h2>
                {shortDay(monday)} – {shortDay(addDays(monday, 6))}
              </h2>
              <ol className="plan-days">
                {WEEKDAYS.map((_, i) => {
                  const date = addDays(monday, i);
                  const day = dayKey(date);
                  if (day < plan.startedAt || (day > today && !byDay.has(day))) return null;
                  return (
                    <li key={day} className={`card plan-day${day === today ? ' is-today' : ''}${day < today ? ' is-past' : ''}`} aria-current={day === today ? 'date' : undefined}>
                      <h3>
                        {date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                        {day === today && <span className="pill">Today</span>}
                      </h3>
                      {day === plan.date && (
                        <p className="plan-day__goal">
                          <Icon name="target" />
                          {goalName(plan)} goal day
                        </p>
                      )}
                      <DayBody view={view} day={day} />
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
          {ahead < allAhead && (
            <button className="btn" onClick={() => setAhead(ahead + 4)}>
              Show more weeks
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function DayBody({ view, day }: { view: StudyPlanView; day: string }) {
  const today = dayKey(view.now);
  const planned: PlanDay | undefined = day < today ? undefined : view.days.find((d) => d.day === day);
  const done = doneOn(view.log, day);
  const tasks = planned?.tasks ?? [];
  if (done.length || tasks.length) return <PlanTasks language={view.language} done={done} tasks={tasks} open={day === today} />;
  return <p className="plan-day__none">{planned?.rest ? 'Rest day' : day < today ? 'No study' : 'Nothing due'}</p>;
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
        <b>{Math.max(0, left)}</b> {left === 1 ? 'day' : 'days'} left until {shortDay(parseDay(plan.date))}
      </p>
      <span className="progress" role="progressbar" aria-label="Lessons in this plan" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <span className="progress__bar" style={{ width: `${percent}%` }} />
      </span>
      <p className="muted small">
        {percent}% done · {words.done} of {words.total} {language === 'ko' ? 'letters and words' : 'words'} taught
      </p>
      {complete ? (
        <p>Every lesson in this plan is done. Reviews keep the words fresh.</p>
      ) : left < 0 ? (
        <p>
          Your goal date passed. <Link to={settingsOf(language)}>Choose your next one</Link>
        </p>
      ) : late ? (
        <p>
          {finish ? `At this pace the last lesson lands on ${shortDay(parseDay(finish))}. ` : 'At this pace the date is out of reach. '}
          <Link to={settingsOf(language)}>{extra ? `Add about ${extra} min a day` : 'Choose a later date'}</Link>
        </p>
      ) : (
        <p className="plan-goal__ok">
          <Icon name="check" />
          On track: last lesson on {shortDay(parseDay(finish!))}
        </p>
      )}
    </article>
  );
}

/** One day at a time, today first, with the week's streak on top. */
function DayPicker({ view }: { view: StudyPlanView }) {
  const { state } = useProgress();
  const { now, plan, days } = view;
  const [offset, setOffset] = useState(0);
  const date = addDays(now, offset);
  const day = dayKey(date);
  const tasks = days.find((d) => d.day === day && offset >= 0)?.tasks ?? [];
  const done = doneOn(view.log, day);
  const streak = currentStreak(state.activity, now);
  const monday = mondayOf(now);
  const name = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : offset === -1 ? 'Yesterday' : date.toLocaleDateString(undefined, { weekday: 'long' });
  const percent = done.length + tasks.length ? Math.round((done.length / (done.length + tasks.length)) * 100) : 0;
  return (
    <article className="card plan-today">
      <p className="plan-streak__title">{streak}-day streak</p>
      <ol className="plan-streak">
        {WEEKDAYS.map((weekday, i) => {
          const studied = state.activity[dayKey(addDays(monday, i))] > 0;
          return (
            <li key={weekday} className={studied ? 'is-done' : ''}>
              <span aria-hidden="true">{studied && <Icon name="check" />}</span>
              <abbr title={weekday}>{weekday.slice(0, 3)}</abbr>
              {studied && <span className="visually-hidden">studied</span>}
            </li>
          );
        })}
      </ol>
      <div className="plan-today__head">
        <h2 aria-live="polite">{name}</h2>
        {tasks.length > 0 && <span className="muted small">~{minutesLabel(totalMinutes(tasks))} left</span>}
      </div>
      {offset === 0 && (
        <span className="progress" role="progressbar" aria-label="Today’s tasks" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <span className="progress__bar" style={{ width: `${percent}%` }} />
        </span>
      )}
      {offset === 0 && done.length > 0 && !tasks.length && <p className="plan-goal__ok">Done for today. See you tomorrow.</p>}
      <DayBody view={view} day={day} />
      <div className="plan-today__nav">
        <button className="btn btn-small" disabled={day <= plan.startedAt} onClick={() => setOffset(offset - 1)}>
          <Icon name="back" />
          Day before
        </button>
        <button className="btn btn-small" disabled={!days.some((d) => d.day > day)} onClick={() => setOffset(offset + 1)}>
          Day after
          <Icon name="arrow" />
        </button>
      </div>
    </article>
  );
}
