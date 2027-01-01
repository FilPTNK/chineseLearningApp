import { describe, expect, it } from 'vitest';
import { coinsToDraw, flyCoins, shownBalance, type Burst } from '../lib/coinFlight';

const burst = (amount: number, count: number, landed: number): Burst => ({ id: 1, x: 0, y: 0, amount, count, landed, away: false });

describe('coins in the air', () => {
  it('climb to the saved balance and stop exactly on it', () => {
    const shown = Array.from({ length: 11 }, (_, landed) => shownBalance(65, [burst(15, 10, landed)]));
    expect(shown[0]).toBe(50);
    expect(shown[10]).toBe(65);
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
  });

  it('count together when two rewards are collected quickly', () => {
    expect(shownBalance(45, [burst(10, 8, 0), burst(15, 9, 0)])).toBe(20);
    expect(shownBalance(45, [])).toBe(45);
  });

  it('never show less than nothing', () => {
    expect(shownBalance(0, [burst(10, 8, 0)])).toBe(0);
  });

  it('are 8 to 12, and more out of the chest', () => {
    expect([10, 15, 20, 70].map((n) => coinsToDraw(n))).toEqual([8, 9, 12, 12]);
    expect(coinsToDraw(15, true)).toBe(18);
  });

  it('do not fly without a balance on the page', () => {
    expect(flyCoins(document.body, 10)).toBe(false);
  });
});
