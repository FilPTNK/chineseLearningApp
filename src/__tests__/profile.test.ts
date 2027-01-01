import { coverOf, crop, isAvatar } from '../lib/profile';
import type { Round } from '../lib/rewards';
import { recentActivity } from '../pages/Profile';

it('cuts the middle out of a photo', () => {
  expect(crop(4000, 3000, [320, 320])).toEqual([500, 0, 3000, 3000]);
  expect(crop(1000, 2000, [1000, 300])).toEqual([0, 850, 1000, 300]);
});

it('falls back when a saved picture is not known', () => {
  expect(isAvatar('photo')).toBe(false);
  expect(coverOf('photo')).toBe('hills');
  expect(coverOf('river')).toBe('river');
});

it('puts rounds of one kind on one day in one line, newest first', () => {
  const at = (day: number, hour: number) => new Date(2027, 0, day, hour).getTime();
  const round = (time: number, kind: Round['kind'], xp: number): Round => ({ at: time, kind, language: 'zh', items: 5, correct: 5, xp });
  const lines = recentActivity([round(at(1, 9), 'lesson', 10), round(at(2, 9), 'lesson', 10), round(at(3, 9), 'review', 7), round(at(3, 10), 'lesson', 12), round(at(3, 11), 'review', 8)], new Date(2027, 0, 3, 12));
  expect(lines.map((l) => [l.when, l.kind, l.rounds, l.xp])).toEqual([
    ['Today', 'review', 2, 15],
    ['Today', 'lesson', 1, 12],
    ['Yesterday', 'lesson', 1, 10],
    ['Jan 1', 'lesson', 1, 10],
  ]);
});
