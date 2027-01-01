import type { HangulItem } from './hangul';

/**
 * Keeps questions about words to one right answer: a wrong option must not mean, or sound, the same
 * as the right one. 商店 and 店 are both "store"; 他 and 她 are both tā.
 */
type Word = Pick<HangulItem, 'text' | 'roman' | 'meaning' | 'also'>;

/** Pairs too close to offer against each other that their dictionary meanings don't show. Written by hand. */
const NEAR = [
  ['早上', '上午'], ['那边', '那儿', '那里'], ['好看', '漂亮'], ['工作', '上班'], ['号', '日'],
  ['岁', '年'], ['还', '再'], ['不', '没有'], ['很', '真', '非常', '太'],
  ['一下', '一点儿', '有点儿'], ['男', '先生'], ['女', '女士'], ['想', '要'], ['没事', '没关系'], ['正在', '现在'],
  // Korean
  ['감사합니다', '고맙습니다'], ['안녕히 가세요', '안녕히 계세요'], ['저', '제'], ['언니', '누나'], ['오빠', '형'], ['엄마', '어머니'], ['아빠', '아버지'],
  ['일', '하나'], ['이', '둘', '이분'], ['삼', '셋'], ['사', '넷'], ['오', '다섯'], ['육', '여섯'], ['칠', '일곱'], ['팔', '여덟'], ['구', '아홉'], ['십', '열'],
  ['정말', '진짜', '아주', '많이'], ['안', '못'], ['하고', '그리고', '같이'], ['시', '시간'], ['그럼', '그래서', '그런데', '그래요'], ['오다', '들어오다'],
  ['네', '그래요', '좋아요', '괜찮아요'], ['죄송합니다', '미안해요'], ['명', '사람', '여러분'], ['밥', '음식'], ['주말', '토요일', '일요일'],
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
  // Two words with different Vietnamese meanings can still be the same in English, and the other way round.
  const all = (word: Word) => [...senses(word.meaning ?? ''), ...(word.also ? senses(word.also) : [])];
  const other = new Set(all(b));
  return all(a).some((s) => other.has(s));
}
