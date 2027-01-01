import { expect, it } from 'vitest';
import { REVEAL_AT, ROLL_MS, rollSteps } from '../lib/reveal';

it.each([5, 13, 20, 130])('rolls through numbers as long as %i, slowing down, and stops on it', (target) => {
  const steps = rollSteps(target);
  expect(steps.length).toBeGreaterThan(10);
  expect(steps[steps.length - 1]).toEqual({ at: ROLL_MS, value: target });
  expect(steps[steps.length - 2].value).not.toBe(target);
  for (const { value } of steps) expect(String(value)).toHaveLength(String(target).length);
  const gaps = steps.slice(1).map((step, i) => step.at - steps[i].at);
  expect(gaps[gaps.length - 2]).toBeGreaterThan(gaps[0]);
});

it('never shows the same number twice in a row, even with a stuck random', () => {
  for (const stuck of [0, 0.5, 0.999]) {
    const values = rollSteps(13, () => stuck).slice(0, -2).map((step) => step.value);
    values.slice(1).forEach((value, i) => expect(value).not.toBe(values[i]));
  }
});

it('shows one result after another, the second only when XP has stopped', () => {
  expect(REVEAL_AT[1]).toBeGreaterThan(REVEAL_AT[0] + ROLL_MS);
  expect(REVEAL_AT[2]).toBeGreaterThan(REVEAL_AT[1]);
});
