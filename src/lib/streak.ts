/** Local calendar day as YYYY-MM-DD. */
export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface Streak {
  /** Days studied in a row, ending today. One that reached yesterday is alive until today is over. */
  current: number;
  best: number;
  /** Missed days that a shield saved. They keep the streak, but don't add to it. */
  saved: ReadonlySet<string>;
  /** Shields left. */
  shields: number;
}

/**
 * Worked out from the days studied and the days shields were bought, so there is nothing to store when a shield is
 * used. A gap is saved only when there are shields for all of it; otherwise the streak ends and they are kept.
 */
export function streakOf(activity: Record<string, number>, today: Date, shieldDays: string[] = []): Streak {
  const number = (key: string) => {
    const [y, m, d] = key.split('-').map(Number);
    return Date.UTC(y, m - 1, d) / 86_400_000;
  };
  const key = (day: number) => new Date(day * 86_400_000).toISOString().slice(0, 10);
  const now = number(dayKey(today));
  const bought = shieldDays.map(number);
  const saved = new Set<string>();
  const days = Object.keys(activity).filter((d) => activity[d] > 0).map(number).filter((d) => d <= now).sort((a, b) => a - b);
  let current = 0;
  let best = 0;
  /** Whether shields cover every missed day between two others. */
  const covers = (from: number, to: number) => {
    const missed = to - from - 1;
    if (missed <= 0) return true;
    if (bought.filter((d) => d <= from + 1).length - saved.size < missed) return false;
    for (let day = from + 1; day < to; day++) saved.add(key(day));
    return true;
  };
  days.forEach((day, i) => {
    current = i > 0 && covers(days[i - 1], day) ? current + 1 : 1;
    best = Math.max(best, current);
  });
  if (days.length && !covers(days[days.length - 1], now)) current = 0;
  return { current, best, saved, shields: bought.length - saved.size };
}

export function addActivity(activity: Record<string, number>, now: Date, count = 1): Record<string, number> {
  const key = dayKey(now);
  return { ...activity, [key]: (activity[key] ?? 0) + count };
}
