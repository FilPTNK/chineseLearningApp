import { useState } from 'react';
import { locale, t } from '../lib/i18n';
import { dayKey } from '../lib/streak';
import { useProgress } from '../state/ProgressContext';
import { useGame } from '../state/useGame';
import { Icon } from './Icon';

const WEEKDAYS = [t('Mon'), t('Tue'), t('Wed'), t('Thu'), t('Fri'), t('Sat'), t('Sun')];

/** One month of the calendar: days studied, and days a shield saved. */
export function StreakMonth() {
  const { state } = useProgress();
  const { streak, now } = useGame();
  const [back, setBack] = useState(0);
  const first = new Date(now.getFullYear(), now.getMonth() - back, 1);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const blanks = (first.getDay() + 6) % 7;
  const title = first.toLocaleDateString(locale('en'), { month: 'long', year: 'numeric' });
  return (
    <article className="card streak-month">
      <div className="streak-month__head">
        <button type="button" className="btn btn-ghost" aria-label={t('Previous month')} onClick={() => setBack(back + 1)}>
          <Icon name="back" />
        </button>
        <h2 aria-live="polite">{title}</h2>
        <button type="button" className="btn btn-ghost" aria-label={t('Next month')} disabled={back === 0} onClick={() => setBack(back - 1)}>
          <Icon name="arrow" />
        </button>
      </div>
      <ol className="streak-days">
        {WEEKDAYS.map((day) => (
          <li key={day} className="streak-days__name" aria-hidden="true">
            {day}
          </li>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const key = dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1));
          const mark = state.activity[key] > 0 ? 'is-done' : streak.saved.has(key) ? 'is-saved' : '';
          return (
            <li key={key} className={`${mark}${key === dayKey(now) ? ' is-today' : ''}`.trim()} style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}>
              {i + 1}
              {mark && <span className="visually-hidden">{mark === 'is-done' ? t(', studied') : t(', saved by a shield')}</span>}
            </li>
          );
        })}
      </ol>
      <p className="streak-key muted small">
        <span className="is-done" aria-hidden="true" />{' '}{t('Studied {0} Saved by a shield', <span className="is-saved" aria-hidden="true" />)}
      </p>
    </article>
  );
}
