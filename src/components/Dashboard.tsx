import { Link } from 'react-router-dom';
import { locale, t } from '../lib/i18n';
import { heatmapWeeks, lastDays, levelProgress, STAGES, stageCounts } from '../lib/dashboard';
import type { Language } from '../lib/language';
import type { Card } from '../lib/srs';
import type { VocabSource } from '../lib/vocabSource';
import { useProgress } from '../state/ProgressContext';
import { useStudyPlan } from '../state/useStudyPlan';
import { ChartCard, ColumnChart, DonutChart, Heatmap, ProgressBars, useContainerWidth } from './Charts';
import { Icon } from './Icon';
import { minutesLabel, PlanTasks, totalMinutes } from './PlanTasks';

const STAGE_COLORS = STAGES.map((_, i) => `var(--chart-stage-${i + 1})`);
const STAGE_NOTES = [t('Just learned or missed'), t('Next review in 1 day'), t('In 3 days'), t('In 7 days'), t('In 14 days')];

const shortDate = (d: Date) => d.toLocaleDateString(locale(), { month: 'short', day: 'numeric' });
const longDate = (d: Date) => d.toLocaleDateString(locale(), { weekday: 'short', month: 'short', day: 'numeric' });

/** Today's tasks from the study plan, or an invitation to make one. */
export function TodayPlan({ language }: { language: Language }) {
  const view = useStudyPlan(language);
  if (!view) {
    return (
      <article className="card plan-invite">
        <Icon name="calendar" />
        <div>
          <h2>{t('Make a study plan')}</h2>
          <p className="muted small">{t('Choose a goal date and get lessons and reviews for each day.')}</p>
        </div>
        <Link to={`/${language}/plan/settings`} className="btn">
          {t('Make my plan')}
        </Link>
      </article>
    );
  }
  const { tasks, done, rest } = view.today;
  return (
    <article className="card plan-home">
      <div className="section-head">
        <h2>{t('Today’s plan')}</h2>
        <Link to={`/${language}/plan`} className="text-link">
          {t('See this week')}
        </Link>
      </div>
      <p className="muted small">
        {tasks.length ? t('~{0} left', minutesLabel(totalMinutes(tasks))) : rest && !done.length ? t('Rest day') : t('Done for today')}
      </p>
      <PlanTasks language={language} done={done} tasks={tasks} />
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
    axisLabel: i === days.length - 1 ? t('Today') : (days.length - 1 - i) % 7 === 0 ? shortDate(d.date) : undefined,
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
      { label: t('Mastered'), value: l.mastered, color: 'var(--chart-stage-5)' },
      { label: t('Learning|stage'), value: l.learned - l.mastered, color: 'var(--chart-stage-2)' },
    ],
  }));

  return (
    <div className="dash-grid">
      <ChartCard
        className="span-2"
        title={t('Daily activity')}
        subtitle={t('{0} words practiced on {1} of the last 30 days', total30.toLocaleString(locale()), activeDays)}
        table={{ columns: [t('Day'), t('Words')], rows: days.map((d) => [longDate(d.date), d.count]) }}
      >
        <ColumnChart
          data={activity}
          unit="words"
          goal={{ value: goal, label: t('Goal {0}', goal) }}
          ariaLabel={t('Words practiced per day, last 30 days')}
        />
      </ChartCard>

      <ChartCard
        className="span-2"
        title={t('Memory strength')}
        subtitle={t('Your words by review stage')}
        table={{ columns: [t('Stage'), t('Words')], rows: segments.map((s) => [s.label, s.value]) }}
      >
        <DonutChart segments={segments} centerLabel={t('words learned')} />
      </ChartCard>

      <ChartCard
        className="span-2"
        title={levelsTitle}
        subtitle={t('Words learned in each level')}
        table={{
          columns: [t('Level'), t('Mastered'), t('Learning|stage'), t('Total words')],
          rows: levels.map((l) => [vocab.levelName(l.hsk), l.mastered, l.learned - l.mastered, l.total]),
        }}
      >
        <ProgressBars rows={levelRows} />
      </ChartCard>

      <StudyCalendar activity={state.activity} goal={goal} now={now} />
    </div>
  );
}

const LEVEL_NAMES = [t('No practice'), t('Under half your goal'), t('Under your goal'), t('Goal reached'), t('Twice your goal')];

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
      ? first.date.toLocaleDateString(locale(), { month: 'short' })
      : undefined;
  };
  const days = grid.flat().filter((d) => d !== null);
  const goalDays = days.filter((d) => d.count >= goal).length;

  return (
    <ChartCard
      className="span-2"
      title={t('Study calendar')}
      subtitle={t('Daily goal reached on {0} of the last {1} days', goalDays, days.length)}
      table={{
        columns: [t('Day'), t('Words')],
        rows: days.filter((d) => d.count > 0).map((d) => [longDate(d.date), d.count]),
      }}
    >
      <div ref={ref}>
        <Heatmap weeks={weeks} monthLabel={monthLabel} unit="words" cell={cell} />
      </div>
      <div className="heat-legend" aria-hidden="true">
        <span>{t('Less')}</span>
        {LEVEL_NAMES.map((name, i) => (
          <span key={name} className={`heat-legend__cell heat-${i}`} title={name} />
        ))}
        <span>{t('More')}</span>
        <span className="heat-legend__note">{t('Last shade = twice your daily goal')}</span>
      </div>
    </ChartCard>
  );
}
