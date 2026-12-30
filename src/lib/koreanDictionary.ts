import { searchWords } from './decks';
import { ALL_HANGUL_ITEMS, HANGUL_UNITS, type HangulItem } from './hangul';
import { isLetter } from './hangulQuiz';
import { KOREAN_VOCAB, TOPIK_LEVELS } from './koreanVocab';
import type { Lesson, Word } from './types';

const lessonByWord = new Map<string, Lesson>(TOPIK_LEVELS.flatMap((level) => KOREAN_VOCAB.lessonsForLevel(level).flatMap((l) => l.wordIds.map((id) => [id, l] as const))));
/** The word lesson that teaches writing it. */
export const topikLessonOf = (id: string) => lessonByWord.get(id);

let pending: Promise<Word[]> | undefined;
/** Every TOPIK word, easiest level first, then the words only the lessons teach. Fetched on the first search. */
export function loadKoreanDictionary(): Promise<Word[]> {
  pending ??= Promise.all([...TOPIK_LEVELS, 0].map(KOREAN_VOCAB.loadLevel)).then((levels) => {
    const words = new Map<string, Word>();
    for (const level of levels) for (const [id, word] of level) if (!words.has(id) && /[가-힣]/.test(word.hanzi)) words.set(id, word);
    return [...words.values()];
  });
  pending.catch(() => (pending = undefined));
  return pending;
}

export const searchKorean = (words: Word[], query: string) => searchWords(words, query);

const LETTERS = ALL_HANGUL_ITEMS.filter(isLetter);
/** Letters by themselves or by their sound: ㄱ, g and k all find ㄱ. */
export function searchLetters(query: string): HangulItem[] {
  const q = query.trim().toLowerCase();
  return LETTERS.filter((l) => l.text === q || l.roman.split(/[\s/,]+/).includes(q));
}
export const unitOfLetter = (id: string) => HANGUL_UNITS.find((u) => u.items.some((i) => i.id === id));
