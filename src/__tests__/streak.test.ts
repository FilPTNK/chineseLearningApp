import { addActivity, dayKey, streakOf } from '../lib/streak';

const currentStreak = (activity: Record<string, number>, today: Date) => streakOf(activity, today).current;
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

describe('streaks', () => {
  it('formats local days', () => {
    expect(dayKey(at(2026, 3, 7))).toBe('2026-03-07');
  });

  it('counts consecutive active days ending today', () => {
    const activity = { '2026-03-05': 4, '2026-03-06': 1, '2026-03-07': 2 };
    expect(currentStreak(activity, at(2026, 3, 7))).toBe(3);
  });

  it('keeps yesterday’s streak alive until today ends', () => {
    const activity = { '2026-03-05': 4, '2026-03-06': 1 };
    expect(currentStreak(activity, at(2026, 3, 7, 23))).toBe(2);
  });

  it('breaks on a missed day', () => {
    const activity = { '2026-03-04': 4, '2026-03-06': 1 };
    expect(currentStreak(activity, at(2026, 3, 8))).toBe(0);
    expect(currentStreak(activity, at(2026, 3, 6))).toBe(1);
  });

  it('crosses month boundaries', () => {
    const activity = { '2026-02-28': 1, '2026-03-01': 1 };
    expect(currentStreak(activity, at(2026, 3, 1))).toBe(2);
  });

  it('adds activity to the current day', () => {
    const now = at(2026, 3, 7);
    expect(addActivity(addActivity({}, now), now, 2)).toEqual({ '2026-03-07': 3 });
  });

  it('finds the longest run of active days, across month ends', () => {
    expect(streakOf({}, at(2026, 3, 7)).best).toBe(0);
    expect(streakOf({ '2026-02-27': 1, '2026-02-28': 2, '2026-03-01': 1, '2026-03-05': 3, '2026-03-06': 0 }, at(2026, 3, 7)).best).toBe(3);
  });
});

describe('streak shields', () => {
  const activity = { '2026-03-04': 1, '2026-03-05': 1, '2026-03-07': 1 };

  it('saves a missed day without counting it', () => {
    expect(streakOf(activity, at(2026, 3, 7), ['2026-03-05'])).toEqual({ current: 3, best: 3, saved: new Set(['2026-03-06']), shields: 0 });
  });

  it('cannot save a day that was over before it was bought', () => {
    expect(streakOf(activity, at(2026, 3, 7), ['2026-03-07'])).toMatchObject({ current: 1, shields: 1 });
  });

  it('works while the learner is still away', () => {
    expect(streakOf({ '2026-03-04': 1 }, at(2026, 3, 6), ['2026-03-04'])).toMatchObject({ current: 1, shields: 0 });
  });

  it('is kept when the gap is too long to save', () => {
    expect(streakOf({ '2026-03-04': 1 }, at(2026, 3, 9), ['2026-03-04', '2026-03-04'])).toMatchObject({ current: 0, best: 1, shields: 2 });
  });
});
