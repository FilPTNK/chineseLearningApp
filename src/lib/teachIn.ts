import { useSyncExternalStore } from 'react';

/**
 * The language a learner reads meanings in, not the one they study. Only words of the Chinese course have
 * Vietnamese so far; everything else falls back to English. Per device, like the theme.
 */
export type TeachIn = 'vi' | 'en';

const KEY = 'hanzi-trainer:teach-in';

function read(): TeachIn {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === 'vi' || raw === 'en') return raw;
  } catch {
    // Storage blocked: go by the browser.
  }
  return typeof navigator !== 'undefined' && navigator.languages?.some((l) => l.toLowerCase().startsWith('vi')) ? 'vi' : 'en';
}

let value = read();
const listeners = new Set<() => void>();

export const getTeachIn = (): TeachIn => value;

export function setTeachIn(next: TeachIn): void {
  value = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Storage blocked: keep the choice for this visit only.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useTeachIn = (): TeachIn => useSyncExternalStore(subscribe, getTeachIn, () => 'en');
