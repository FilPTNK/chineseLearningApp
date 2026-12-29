import type { HangulItem } from './hangul';

/**
 * Keeps questions about Chinese words to one right answer: a wrong option must not mean, or sound, the same
 * as the right one. 商店 and 店 are both "store"; 他 and 她 are both tā.
 */
type Word = Pick<HangulItem, 'text' | 'roman' | 'meaning'>;

/** Pairs too close to offer against each other that their dictionary meanings don't show. Written by hand. */
const NEAR = [
  ['早上', '上午'], ['那边', '那儿', '那里'], ['好看', '漂亮'], ['工作', '上班'], ['号', '日'],
  ['岁', '年'], ['还', '再'], ['不', '没有'], ['很', '真', '非常', '太'],
  ['一下', '一点儿', '有点儿'], ['男', '先生'], ['女', '女士'], ['想', '要'], ['没事', '没关系'], ['正在', '现在'],
];

/** The separate meanings in a dictionary entry: "to be; yes" → be… A note-only entry like "(particle)" is kept whole. */
function senses(meaning: string): string[] {
  const list = meaning
    .replace(/\(.*?\)/g, '')
    .split(/[;,?!]/)
    .map((s) =>
      s
        .toLowerCase()
        .replace(/[.’']/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^(to be|to|a|an|the) /, ''),
    )
    .filter(Boolean);
  return list.length ? list : [meaning.trim().toLowerCase()];
}

/** Pinyin with tones, without spaces or capitals. */
export const soundOf = (roman: string) => roman.normalize('NFC').toLowerCase().replace(/[^\p{L}]/gu, '');

export const soundsAlike = (a: Word, b: Word) => soundOf(a.roman) === soundOf(b.roman);

/**
 * Whether two words could both answer "which word means this?". `loose` lets a word stand next to one it is
 * part of (好 and 你好), for the first lessons, which have too few words to be picky.
 */
export function clashes(a: Word, b: Word, loose = false): boolean {
  if (a.text === b.text) return true;
  if (!loose && (a.text.includes(b.text) || b.text.includes(a.text))) return true;
  if (NEAR.some((group) => group.includes(a.text) && group.includes(b.text))) return true;
  const other = new Set(senses(b.meaning ?? ''));
  return senses(a.meaning ?? '').some((s) => other.has(s));
}
