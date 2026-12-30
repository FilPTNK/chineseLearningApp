import data from '../data/radicals.json';
import type { Radical } from './radicalScenes';

/** One of the 214 Kangxi radicals. Built by src/data/chinese/radicals.ts. */
export interface DirectoryEntry {
  number: number;
  /** Its Sino-Vietnamese name. Never shown, as in Lessons, but people search for it. */
  name: string;
  /** Other ways it is written. */
  forms: string[];
  radical: Radical;
  words: [word: string, pinyin: string, meaning: string][];
}

/** Lowercase, without tone or accent marks. */
export function fold(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');
}

const all = data as unknown as DirectoryEntry[];
/** Those with a picture first, then the rest, each in dictionary order. */
export const radicalDirectory = [...all.filter((r) => !r.radical.plain), ...all.filter((r) => r.radical.plain)];

const lower = (value: string) => value.toLowerCase().normalize('NFC');
const index = (read: (value: string) => string) =>
  new Map(
    all.map((r) => [
      r,
      {
        exact: new Set([r.radical.glyph, ...r.forms, ...[r.radical.pinyin, r.name, ...r.radical.meaning.split(/, /)].map(read)]),
        starts: ` ${read([r.name, r.radical.meaning].join(' ').replace(/[,()]/g, ' '))} `,
        examples: [...r.radical.examples.map((e) => e.char), ...r.words.map(([word]) => word)].join(' '),
        sounds: r.words.flatMap(([, pinyin, meaning]) => [read(pinyin), read(meaning)]),
      },
    ]),
  );
/** Accents only count when they are typed: "cây" is a tree, "cay" is a tree or spicy. */
const folded = index(fold);
const accented = index(lower);

/** Radicals by shape, reading, Vietnamese name or meaning, or a word that has them. Closest matches first. */
export function searchRadicals(query: string): DirectoryEntry[] {
  const key = lower(query.trim());
  if (!key) return radicalDirectory;
  const texts = fold(key) === key ? folded : accented;
  const score = (r: DirectoryEntry) => {
    const text = texts.get(r)!;
    if (text.exact.has(key)) return 0;
    if (text.starts.includes(texts === folded ? ` ${key}` : ` ${key} `)) return 1;
    if (text.examples.includes(key) || text.sounds.includes(key)) return 2;
    return Infinity;
  };
  return radicalDirectory
    .map((r) => ({ r, score: score(r) }))
    .filter((x) => x.score < Infinity)
    .sort((a, b) => a.score - b.score)
    .map((x) => x.r);
}
