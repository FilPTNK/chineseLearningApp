import { createElement, Fragment, type ReactNode } from 'react';
import { getTeachIn } from './teachIn';

/**
 * The interface in Vietnamese. Texts are written in English in the code, inside t(), and src/data/vi.json gives
 * the Vietnamese for each one. It is loaded before the app starts (main.tsx), and changing the language in
 * Settings reloads the page, so t() can be used anywhere, also in constants.
 */
let messages: Record<string, string> = {};

export async function loadMessages(): Promise<void> {
  if (getTeachIn() !== 'vi') return;
  try {
    messages = (await import('../data/vi.json')).default;
    document.documentElement.lang = 'vi';
  } catch {
    // Offline before the file was ever loaded: English still works.
  }
}

/** For dates and numbers. */
export const locale = (english?: string): string | undefined => (document.documentElement.lang === 'vi' ? 'vi' : english);

/**
 * "{0}" stands for the first value, and so on. Vietnamese has no plural: "words" is looked up as "word".
 * What follows "|" tells apart two uses of the same English word, and is never shown.
 */
const find = (key: string) => messages[key] ?? (key.endsWith('s') ? messages[key.slice(0, -1)] : undefined) ?? key.split('|')[0];

type Plain = string | number | null | undefined | false;
export function t(key: string, ...values: Plain[]): string;
export function t(key: string, ...values: ReactNode[]): ReactNode;
export function t(key: string, ...values: ReactNode[]): ReactNode {
  const parts = find(key).split(/\{(\d)\}/).map((part, i) => (i % 2 ? values[Number(part)] : part));
  if (parts.every((part) => typeof part !== 'object' || part === null)) return parts.map((part) => (part === null || part === undefined || typeof part === 'boolean' ? '' : part)).join('');
  return createElement(Fragment, null, ...parts);
}

/** "3 words", "1 word", "3 từ". `one` is a noun listed in vi.json. */
export const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString(locale('en'))} ${t(n === 1 ? one : many)}`;
