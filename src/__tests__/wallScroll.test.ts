import { describe, expect, it } from 'vitest';
import { builtTo, drift, follow, risen, wallAt } from '../lib/wallScroll';

describe('the wall built by scrolling', () => {
  it('is built down to the lower part of the screen and grows with the scroll', () => {
    expect(builtTo(0, 800, 5000)).toBeCloseTo(720);
    let last = 0;
    for (let y = 0; y <= 4200; y += 50) {
      const built = builtTo(y, 800, 5000);
      expect(built).toBeGreaterThan(last);
      last = built;
    }
  });

  it('finishes every tower at the end of the page, even on a page too short to scroll', () => {
    expect(risen(builtTo(4200, 800, 5000), 5000)).toBe(1);
    expect(risen(builtTo(0, 800, 700), 700)).toBe(1);
  });

  it('raises a tower only once the wall reaches it', () => {
    expect(risen(100, 200)).toBe(0);
    expect(risen(330, 200)).toBeCloseTo(0.5);
    expect(risen(900, 200)).toBe(1);
  });

  it('trails a quick flick, then always arrives', () => {
    let seen = 0;
    let ms = 0;
    for (; seen !== 300 && ms < 10000; ms += 16) seen = follow(seen, 300, 800, 16);
    expect(seen).toBe(300);
    expect(ms).toBeGreaterThan(1000);
    expect(ms).toBeLessThan(4000);
    // A long jump starts half a screen away, in either direction.
    expect(follow(0, 9000, 800, 0)).toBe(8600);
    expect(follow(9000, 0, 800, 0)).toBe(400);
  });

  it('drifts tops away from the middle of the screen', () => {
    expect(drift(400, 0, 800)).toBe(0);
    expect(drift(0, 0, 800)).toBe(-1);
    expect(drift(5000, 0, 800)).toBe(1);
  });

  it('follows the wall through every tower', () => {
    const lanes = [0.5, 0.85, 1, 0.85];
    lanes.forEach((x, i) => expect(wallAt(i + 0.5, lanes)).toBeCloseTo(x, 3));
    expect(wallAt(1, lanes)).toBeCloseTo((0.5 + 0.85) / 2, 3);
    expect(wallAt(0, lanes)).toBe(0.5);
    expect(wallAt(9, lanes)).toBe(0.85);
  });
});
