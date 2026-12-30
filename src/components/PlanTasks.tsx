import { Link } from 'react-router-dom';
import type { Language } from '../lib/language';
import { dayKey } from '../lib/streak';
import type { LogEntry, PlanTask, TaskKind } from '../lib/studyPlan';
import { PLAN_COURSE } from '../state/useStudyPlan';
import { Icon, type IconName } from './Icon';

const KINDS: Record<TaskKind, { label: string; icon: IconName }> = {
  lesson: { label: 'New lesson', icon: 'book' },
  review: { label: 'Review', icon: 'replay' },
  writing: { label: 'Writing review', icon: 'pen' },
  checkpoint: { label: 'Checkpoint', icon: 'target' },
};

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const shortDay = (date: Date) => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
export const minutesLabel = (minutes: number) => {
  const m = Math.max(1, Math.round(minutes));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`;
};
export const totalMinutes = (tasks: PlanTask[]) => tasks.reduce((n, t) => n + t.minutes, 0);
/** What was finished on a day. */
export const doneOn = (log: LogEntry[], day: string) => log.filter((e) => dayKey(new Date(e.at)) === day);

function titleOf(task: PlanTask): string {
  if (task.kind === 'lesson') return task.lesson!.title;
  if (task.kind === 'checkpoint') return 'Everything so far';
  return task.kind === 'review' ? plural(task.words, 'card') : `${plural(task.words, 'word')} to write`;
}

function detailOf({ kind, parts, words, minutes }: PlanTask): string {
  const bits: string[] = [];
  if (parts) bits.push(parts.first === parts.last ? `Part ${parts.first} of ${parts.total}` : `Parts ${parts.first}–${parts.last} of ${parts.total}`);
  if (kind === 'lesson' && words) bits.push(plural(words, 'new word'));
  if (kind === 'checkpoint') bits.push(`Up to ${plural(words, 'question')}`);
  return [...bits, `~${minutesLabel(minutes)}`].join(' · ');
}

/** Where a task is done. `plan` brings the learner back to the plan afterwards. */
function linkOf(task: PlanTask, language: Language): string {
  if (task.kind === 'lesson') return `/${language}/lessons/${task.lesson!.slug}?plan=1`;
  if (task.kind === 'writing') return `/${language}/practice?plan=1`;
  return task.kind === 'checkpoint' ? `/${language}/review?plan=checkpoint` : `/${language}/review?plan=1`;
}

/** Tasks of one day: the finished ones with their score, then what is left. Only today's can be opened. */
export function PlanTasks({ language, done, tasks, open = false }: { language: Language; done: LogEntry[]; tasks: PlanTask[]; open?: boolean }) {
  return (
    <ul className="plan-tasks">
      {done.map((e) => (
        <li key={`${e.at}-${e.kind}`} className="plan-task is-done">
          <Icon name="check" />
          <span className="plan-task__text">
            <small>{KINDS[e.kind].label}</small>
            <b>{e.kind === 'lesson' ? (PLAN_COURSE[language].lessons.find((l) => l.slug === e.slug)?.title ?? 'Lesson') : e.kind === 'writing' ? plural(e.words, 'word') : plural(e.words, 'question')}</b>
            {e.part && <small>Part {e.part}</small>}
          </span>
          <span className="plan-task__score">
            {e.score}%<span className="visually-hidden"> right, done</span>
          </span>
        </li>
      ))}
      {tasks.map((task, i) => {
        const content = (
          <>
            <Icon name={KINDS[task.kind].icon} />
            <span className="plan-task__text">
              <small>{KINDS[task.kind].label}</small>
              <b>{titleOf(task)}</b>
              <small>{detailOf(task)}</small>
            </span>
          </>
        );
        return (
          <li key={i}>
            {open ? (
              <Link to={linkOf(task, language)} className={`plan-task plan-task--${task.kind}`}>
                {content}
                <Icon name="arrow" className="plan-task__go" />
              </Link>
            ) : (
              <div className={`plan-task plan-task--${task.kind}`}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
