import { Link } from 'react-router-dom';
import { heatmapWeeks, lastDays, levelProgress, STAGES, stageCounts } from '../lib/dashboard';
import type { Language } from '../lib/language';
import type { Card } from '../lib/srs';
import { dayKey } from '../lib/streak';
import type { VocabSource } from '../lib/vocabSource';
import { useProgress } from '../state/ProgressContext';
import { useStudyPlan } from '../state/useStudyPlan';
import { ChartCard, ColumnChart, DonutChart, Heatmap, ProgressBars, useContainerWidth } from './Charts';
import { Icon } from './Icon';
import { doneOn, minutesLabel, PlanTasks, totalMinutes } from './PlanTasks';

const STAGE_COLORS = STAGES.map((_, i) => `var(--chart-stage-${i + 1})`);
const STAGE_NOTES = ['Just learned or missed', 'Next review in 1 day', 'In 3 days', 'In 7 days', 'In 14 days'];

const shortDate = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const longDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** Today's tasks from the study plan, or an invitation to make one. */
export function TodayPlan({ language }: { language: Language }) {
  const view = useStudyPlan(language);
  if (!view) {
    return (
      <article className="card plan-invite">
        <Icon name="calendar" />
        <div>
          <h2>Make a study plan</h2>
          <p className="muted small">Choose a goal date and get lessons and reviews for each day.</p>
        </div>
        <Link to={`/${language}/plan/settings`} className="btn">
          Make my plan
        </Link>
      </article>
    );
  }
  const [today] = view.days;
  const done = doneOn(view.log, dayKey(view.now));
  return (
    <article className="card plan-home">
      <div className="section-head">
        <h2>Today’s plan</h2>
        <Link to={`/${language}/plan`} className="text-link">
          See the whole plan
        </Link>
      </div>
      <p className="muted small">
        {today?.tasks.length ? `~${minutesLabel(totalMinutes(today.tasks))} left` : today?.rest && !done.length ? 'Rest day' : 'Done for today'}
      </p>
      <PlanTasks language={language} done={done} tasks={today?.tasks ?? []} open />
    </article>
  );
}

/** Activity, memory strength, levels and calendar. `cards` are the review cards of the words in `vocab`. */
export function Dashboard({ cards: srs, vocab, levels: shown, levelsTitle }: { cards: Record<string, Card>; vocab: VocabSource; levels: number[]; levelsTitle: string }) {
  const { state } = useProgress();
  const now = new Date();
  const goal = state.settings.dailyGoal;

  const days = lastDays(state.activity, 30, now);
  const total30 = days.reduce((n, d) => n + d.count, 0);
  const activeDays = days.filter((d) => d.count > 0).length;
  const activity = days.map((d, i) => ({
    key: d.day,
    label: longDate(d.date),
    value: d.count,
    axisLabel: i === days.length - 1 ? 'Today' : (days.length - 1 - i) % 7 === 0 ? shortDate(d.date) : undefined,
  }));

  const stages = stageCounts(srs);
  const segments = STAGES.map((label, i) => ({
    label,
    value: stages[i],
    color: STAGE_COLORS[i],
    note: STAGE_NOTES[i],
  }));

  const levels = levelProgress(srs, vocab, shown);
  const levelRows = levels.map((l) => ({
    label: vocab.levelName(l.hsk),
    total: l.total,
    parts: [
      { label: 'Mastered', value: l.mastered, color: 'var(--chart-stage-5)' },
      { label: 'Learning', value: l.learned - l.mastered, color: 'var(--chart-stage-2)' },
    ],
  }));

  return (
    <div className="dash-grid">
      <ChartCard
        className="span-2"
        title="Daily activity"
        subtitle={`${total30.toLocaleString()} words practiced on ${activeDays} of the last 30 days`}
        table={{ columns: ['Day', 'Words'], rows: days.map((d) => [longDate(d.date), d.count]) }}
      >
        <ColumnChart
          data={activity}
          unit="words"
          goal={{ value: goal, label: `Goal ${goal}` }}
          ariaLabel="Words practiced per day, last 30 days"
        />
      </ChartCard>

      <ChartCard
        className="span-2"
        title="Memory strength"
        subtitle="Your words by review stage"
        table={{ columns: ['Stage', 'Words'], rows: segments.map((s) => [s.label, s.value]) }}
      >
        <DonutChart segments={segments} centerLabel="words learned" />
      </ChartCard>

      <ChartCard
        className="span-2"
        title={levelsTitle}
        subtitle="Words learned in each level"
        table={{
          columns: ['Level', 'Mastered', 'Learning', 'Total words'],
          rows: levels.map((l) => [vocab.levelName(l.hsk), l.mastered, l.learned - l.mastered, l.total]),
        }}
      >
        <ProgressBars rows={levelRows} />
      </ChartCard>

      <StudyCalendar activity={state.activity} goal={goal} now={now} />
    </div>
  );
}

const LEVEL_NAMES = ['No practice', 'Under half your goal', 'Under your goal', 'Goal reached', 'Twice your goal'];

function heatLevel(count: number, goal: number): number {
  if (count <= 0) return 0;
  if (count < goal / 2) return 1;
  if (count < goal) return 2;
  if (count < goal * 2) return 3;
  return 4;
}

function StudyCalendar({ activity, goal, now }: { activity: Record<string, number>; goal: number; now: Date }) {
  const [ref, width] = useContainerWidth<HTMLDivElement>();
  // As many ~12px weeks as fit, up to a year; cells then grow to fill the row.
  const count = Math.min(52, Math.max(8, Math.floor((width - 28) / 15)));
  const cell = Math.min(18, Math.floor((width - 28) / count) - 3);
  const grid = heatmapWeeks(activity, count, now);
  const weeks = grid.map((week) =>
    week.map((d) =>
      d ? { key: d.day, label: longDate(d.date), value: d.count, level: heatLevel(d.count, goal) } : null,
    ),
  );
  const monthLabel = (w: number) => {
    const first = grid[w][0]!;
    const prev = grid[w - 1]?.[0];
    return !prev || prev.date.getMonth() !== first.date.getMonth()
      ? first.date.toLocaleDateString(undefined, { month: 'short' })
      : undefined;
  };
  const days = grid.flat().filter((d) => d !== null);
  const goalDays = days.filter((d) => d.count >= goal).length;

  return (
    <ChartCard
      className="span-2"
      title="Study calendar"
      subtitle={`Daily goal reached on ${goalDays} of the last ${days.length} days`}
      table={{
        columns: ['Day', 'Words'],
        rows: days.filter((d) => d.count > 0).map((d) => [longDate(d.date), d.count]),
      }}
    >
      <div ref={ref}>
        <Heatmap weeks={weeks} monthLabel={monthLabel} unit="words" cell={cell} />
      </div>
      <div className="heat-legend" aria-hidden="true">
        <span>Less</span>
        {LEVEL_NAMES.map((name, i) => (
          <span key={name} className={`heat-legend__cell heat-${i}`} title={name} />
        ))}
        <span>More</span>
        <span className="heat-legend__note">Last shade = twice your daily goal</span>
      </div>
    </ChartCard>
  );
}
