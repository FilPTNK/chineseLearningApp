import { Link } from 'react-router-dom';
import type { Language } from '../lib/language';
import { groupLessons, percentDone, sumUp, type LogEntry, type PlanTask, type TaskKind } from '../lib/studyPlan';
import { PLAN_COURSE } from '../state/useStudyPlan';
import { Icon, type IconName } from './Icon';

const ICONS: Record<TaskKind, IconName> = { lesson: 'book', review: 'replay', writing: 'pen', checkpoint: 'target' };

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const shortDay = (date: Date) => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export const minutesLabel = (minutes: number) => {
  const m = Math.max(1, Math.round(minutes));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`;
};
export const totalMinutes = (tasks: PlanTask[]) => tasks.reduce((n, t) => n + t.minutes, 0);

function titleOf(task: PlanTask & { more?: number }): string {
  if (task.kind === 'lesson') return task.more ? `${task.lesson!.title} + ${task.more} more` : task.lesson!.title;
  if (task.kind === 'checkpoint') return 'Checkpoint';
  return task.kind === 'review' ? `Review ${plural(task.words, 'card')}` : `Write ${plural(task.words, 'word')}`;
}

function detailOf({ kind, parts, words, minutes }: PlanTask): string {
  const bits: string[] = [];
  if (parts) bits.push(parts.first === parts.last ? `Part ${parts.first} of ${parts.total}` : `Parts ${parts.first}–${parts.last} of ${parts.total}`);
  if (kind === 'lesson' && words) bits.push(plural(words, 'new word'));
  if (kind === 'checkpoint') bits.push(`Up to ${plural(words, 'question')}`);
  return [...bits, `~${minutesLabel(minutes)}`].join(' · ');
}

/** Where a task is done. `plan` brings the learner back to the plan afterwards. */
function linkOf(task: PlanTask & { part?: number }, language: Language): string {
  // The part itself: a later day can be studied before an earlier one.
  const part = task.part ?? task.parts?.first;
  if (task.kind === 'lesson') return `/${language}/lessons/${task.lesson!.slug}?plan=1${part ? `&part=${part}` : ''}`;
  if (task.kind === 'writing') return `/${language}/practice?plan=1`;
  return task.kind === 'checkpoint' ? `/${language}/review?plan=checkpoint` : `/${language}/review?plan=1`;
}

/** What was finished, in a few words. The name of the lesson only when there was just one. */
function doneTitle(log: LogEntry[], language: Language): string {
  const { lessons, questions, written } = sumUp(log);
  const bits: string[] = [];
  if (lessons.length === 1) bits.push(PLAN_COURSE[language].lessons.find((l) => l.slug === lessons[0])?.title ?? '1 lesson');
  if (lessons.length > 1) bits.push(plural(lessons.length, 'lesson'));
  if (questions) bits.push(plural(questions, 'question'));
  if (written) bits.push(`${plural(written, 'word')} written`);
  return bits.join(' · ');
}

/** One day, kept short: a line for everything finished, then a line for each kind of task left. Any day can be studied, also ahead of time. */
export function PlanTasks({ language, done, tasks }: { language: Language; done: LogEntry[]; tasks: PlanTask[] }) {
  return (
    <ul className="plan-tasks">
      {done.length > 0 && (
        <li className="plan-task is-done">
          <Icon name="check" />
          <span className="plan-task__text">
            <b>
              <span className="visually-hidden">Done: </span>
              {doneTitle(done, language)}
            </b>
          </span>
          <span className="plan-task__percent">{percentDone(done, tasks)}% done</span>
        </li>
      )}
      {groupLessons(tasks).map((task) => (
        <li key={task.kind}>
          <Link to={linkOf(task, language)} className={`plan-task plan-task--${task.kind}`}>
            <Icon name={ICONS[task.kind]} />
            <span className="plan-task__text">
              <b>{titleOf(task)}</b>
              <small>{detailOf(task)}</small>
            </span>
            <Icon name="arrow" className="plan-task__go" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
