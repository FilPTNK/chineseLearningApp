import { searchWords } from './decks';
import { fold } from './radical-directory';
import type { Word } from './types';
import { CHINESE_VOCAB } from './vocab';

export interface DictionaryWord extends Word {
  /** Vietnamese, for the words the course teaches. */
  vi?: string;
}

const lessonByWord = new Map(CHINESE_VOCAB.lessons.flatMap((l) => l.wordIds.map((id) => [id, l] as const)));
/** The word lesson that teaches writing it. */
export const lessonOfWord = (id: string) => lessonByWord.get(id);

let pending: Promise<DictionaryWord[]> | undefined;
/** Every HSK word, easiest level first. Fetched on the first search. */
export function loadDictionary(): Promise<DictionaryWord[]> {
  pending ??= Promise.all([
    Promise.all(CHINESE_VOCAB.levels.map(CHINESE_VOCAB.loadLevel)),
    // Only adds Vietnamese, so the search works without it.
    fetch(`${import.meta.env.BASE_URL}course/meanings.json`)
      .then((res) => res.json() as Promise<Record<string, string>>)
      .catch((): Record<string, string> => ({})),
  ]).then(([levels, meanings]) => [...new Map(levels.flatMap((m) => [...m])).values()].map((w) => ({ ...w, vi: meanings[w.id] })));
  pending.catch(() => (pending = undefined));
  return pending;
}

/** Words by character, pinyin or English, then by Vietnamese. Typing accents asks for exactly those. */
export function searchDictionary(words: DictionaryWord[], query: string): DictionaryWord[] {
  const q = query.trim().toLowerCase().normalize('NFC');
  if (!q) return [];
  const key = fold(q);
  const plain = key === q;
  const read = (text: string) => (plain ? fold(text) : text.toLowerCase().normalize('NFC'));
  const exact: DictionaryWord[] = [];
  const partial: DictionaryWord[] = [];
  for (const word of words) {
    if (!word.vi) continue;
    const vi = read(word.vi);
    if (vi.split(/[;,]\s*/).includes(q)) exact.push(word);
    else if (` ${vi.replace(/[;,()]/g, ' ')} `.includes(` ${q} `)) partial.push(word);
  }
  const found = searchWords(words, query) as DictionaryWord[];
  // An accent that pinyin does not have (cây, đi, nước) means the query is Vietnamese.
  const vietnamese = /[đ\u0302\u0303\u0306\u031b\u0323\u0309]/u.test(q.normalize('NFD'));
  return [...new Set(vietnamese ? [...exact, ...partial, ...found] : [...found.slice(0, 20), ...exact, ...found, ...partial])];
}
