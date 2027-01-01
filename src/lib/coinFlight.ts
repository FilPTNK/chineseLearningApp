import { useSyncExternalStore } from 'react';

/** Coins on their way from a Collect button to the balance. The reward is already saved: this only delays the number on screen. */
export interface Burst {
  id: number;
  /** Where they come from, in the window. */
  x: number;
  y: number;
  amount: number;
  /** Coins drawn, not coins earned. */
  count: number;
  landed: number;
  /** The balance is out of view, so a stand-in shows at the top of the window. */
  away: boolean;
}

let bursts: Burst[] = [];
let purse: HTMLElement | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

const set = (next: Burst[]) => {
  bursts = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** The balance the coins fly to. Without one (or once it is gone) nothing flies. */
export function setPurse(element: HTMLElement | null) {
  purse = element;
  if (!element && bursts.length) set([]);
}
export const getPurse = () => purse;

/** 8 to 12 coins for a quest or badge, more out of the chest. */
export const coinsToDraw = (amount: number, chest = false) => (chest ? 18 : Math.min(12, Math.max(8, Math.round(amount * 0.6))));

/** Sends coins from an element to the balance. Returns false when nothing flies: no balance, or reduced motion. */
export function flyCoins(from: Element, amount: number, chest?: boolean): boolean {
  if (!purse || !('animate' in purse) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const start = from.getBoundingClientRect();
  const end = purse.getBoundingClientRect();
  const over = document.elementFromPoint(end.x + end.width / 2, end.y + end.height / 2);
  set([...bursts, { id: nextId++, x: start.x + start.width / 2, y: start.y + start.height / 2, amount, count: coinsToDraw(amount, chest), landed: 0, away: !over || !purse.contains(over) }]);
  return true;
}

/** One more coin has reached the balance. */
export const landCoin = (id: number) => set(bursts.map((b) => (b.id === id ? { ...b, landed: Math.min(b.count, b.landed + 1) } : b)));
export const endBurst = (id: number) => set(bursts.filter((b) => b.id !== id));

/** What the balance shows while coins are still in the air. */
export const shownBalance = (coins: number, flying: Burst[]) => Math.max(0, Math.round(coins - flying.reduce((sum, b) => sum + b.amount * (1 - b.landed / b.count), 0)));

export const useBursts = () => useSyncExternalStore(subscribe, () => bursts);
