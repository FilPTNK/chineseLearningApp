import type { Sentence } from './course';

/**
 * Sentences typed in pinyin (src/data/chinese/hsk1-typing.txt): `type` writes an English sentence in Chinese,
 * `free` answers a question in the learner's own words. `accept` is a regular expression over `plain()` text.
 */
export interface TypingTask {
  kind: 'type' | 'free';
  /** The English sentence, or the Chinese question. */
  prompt: string;
  /** Free answers: how the question is read, and what it means. */
  hint?: string;
  /** The sentence itself, or a good answer. */
  full: Sentence;
  accept: string;
  /** Every word it shows or needs: it is only asked once they have all been taught. */
  needs: string[];
}

const DIGITS = '零一二三四五六七八九';
const inCharacters = (n: number) => (n < 10 ? DIGITS[n] : `${n < 20 ? '' : DIGITS[Math.floor(n / 10)]}十${n % 10 ? DIGITS[n % 10] : ''}`);
/** Spellings that never make an answer wrong, for the answer and the pattern alike. */
const sameSpelling = (text: string) => text.replace(/[她它]/g, '他').replace(/您/g, '你').replace(/([哪这那])里/g, '$1').replace(/儿/g, '').replace(/星期日/g, '星期天');

/** What counts of an answer: no spaces or punctuation, one spelling for words written in two ways. */
export function plain(text: string): string {
  const bare = text.replace(/[^\p{L}\p{N}]/gu, '');
  // "15" is no answer to "write fifteen in characters".
  return sameSpelling(/^\d+$/.test(bare) ? bare : bare.replace(/\d{1,2}/g, (n) => inCharacters(Number(n))));
}

/** Turns the patterns of the text file into a regular expression; the format is described at the top of that file. */
export function patternSource(pattern: string, sets: Record<string, string>): string {
  let text = pattern;
  for (let depth = 0; /\{/.test(text); depth++) {
    if (depth > 5) throw new Error(`Sets inside sets in ${pattern}`);
    text = text.replace(/\{(\w+)\}/g, (_, name: string) => {
      if (!sets[name]) throw new Error(`No set called ${name}`);
      return `(${sets[name]})`;
    });
  }
  return sameSpelling(text)
    .replace(/[\s，。？！]/g, '')
    .replace(/\(/g, '(?:')
    .replace(/\[/g, '(?:')
    .replace(/\]/g, ')?')
    .replace(/\*/g, '[\\u4e00-\\u9fff]{1,6}');
}

export const fits = (answer: string, accept: string) => new RegExp(`^(?:${accept})$`, 'u').test(plain(answer));

/** Characters to look at again, when an answer differs from the sentence in one or two of them: 睡 for 水. */
export function swapped(answer: string, sentence: string): [wrong: string, right: string][] {
  const [a, b] = [answer, sentence].map((t) => [...t.replace(/[^\p{L}\p{N}]/gu, '')]);
  if (a.length !== b.length) return [];
  const pairs = a.flatMap((c, i): [string, string][] => (c === b[i] ? [] : [[c, b[i]]]));
  return pairs.length <= 2 && pairs.length < a.length ? pairs : [];
}
