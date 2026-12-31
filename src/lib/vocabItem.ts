import type { HangulItem } from './hangul';
import type { Word } from './types';

/** A vocabulary word as a quiz item, the shape letters and course words already have. */
export const vocabItem = (word: Word): HangulItem => ({
  id: word.id,
  text: word.hanzi,
  roman: word.pinyin,
  sound: '',
  say: word.hanzi,
  meaning: word.english,
});
