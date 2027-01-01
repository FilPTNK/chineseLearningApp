import hsk1 from '../data/hsk1-words.json';
import hsk2 from '../data/hsk2-words.json';
import { BLANK, type CourseLesson, type CourseUnit, type CourseWord, type Exercise, type Line, type Sentence, type WordUse } from './course';
import { patternSource, type TypingTask } from './typing';

/**
 * Authoring helpers for HSK 1 and 2 of the Chinese course. The data lives in src/data/chinese/;
 * see docs/research/chinese-curriculum.md for the plan behind it.
 *
 * Sentences are written with a space between words ("我 是 学生。"). The helpers drop the spaces, look
 * up the pinyin in the HSK word list and keep the word breaks for "put the words in order" questions.
 */

/**
 * Course cards carry their own prefix. A plain id (`学生`) is a writing card, so finishing a lesson
 * never fills the writing practice with characters the learner hasn't drawn yet.
 */
const ZH_PREFIX = 'zh:';
const LESSON_PREFIX = `${ZH_PREFIX}lesson:`;
export const lessonId = (slug: string) => LESSON_PREFIX + slug;
export const wordId = (hanzi: string) => ZH_PREFIX + hanzi;

/** Names, places and short forms that aren't in the word list: 没 for 没有, 杯 for counting cups. */
const EXTRA: Record<string, string> = {
  您好: 'nín hǎo', 大明: 'Dà Míng', 小林: 'Xiǎo Lín', 王: 'Wáng', 王月: 'Wáng Yuè', 越南: 'Yuè nán', 美国: 'Měi guó', 北京: 'Běi jīng', 没: 'méi', 杯: 'bēi',
};
const WORDS = { ...hsk1, ...hsk2 } as unknown as Record<string, [pinyin: string, english: string]>;
/** Adds the words of a higher level, so its sentences can be given pinyin. */
export const registerWords = (words: typeof WORDS) => void Object.assign(WORDS, words);
export const PUNCTUATION: Record<string, string> = { '，': ',', '。': '.', '？': '?', '！': '!', '、': ',', '：': ':', '；': ';', '…': '…', '”': '”' };
const NUMERAL = /^[零一二三四五六七八九十百千万亿两]+$/;

export function pinyinOf(word: string): string {
  const known = EXTRA[word] ?? WORDS[word]?.[0];
  if (known) return known;
  // Numbers are built from their digits: 二十五 → èr shí wǔ.
  if (NUMERAL.test(word)) return [...word].map(pinyinOf).join(' ');
  throw new Error(`No pinyin for ${word}`);
}

/** Splits "你 好 吗？" into words and the punctuation that follows them. */
export const tokens = (spaced: string) =>
  spaced
    .trim()
    .split(/\s+/)
    .map((part) => /^(.*?)([，。？！、：]*)$/.exec(part)!)
    .map(([, word, marks]) => ({ word, marks }));

function compose(spaced: string): Omit<Sentence, 'en'> {
  const parts = tokens(spaced);
  let start = true;
  const roman = parts.map(({ word, marks }) => {
    let pinyin = pinyinOf(word);
    if (start) pinyin = pinyin[0].toUpperCase() + pinyin.slice(1);
    start = /[。？！]/.test(marks);
    return pinyin + [...marks].map((m) => PUNCTUATION[m]).join('');
  });
  return { text: spaced.replace(/ /g, ''), roman: roman.join(' '), words: parts.map((p) => p.word) };
}

export const s = (spaced: string, en: string): Sentence => ({ ...compose(spaced), en });
export const line = (who: string, spaced: string, en: string): Line => ({ who, ...s(spaced, en) });
export const fill = (spaced: string, en: string, options: string[], note?: string): Exercise => ({
  kind: 'fill',
  text: spaced.replace(/ /g, ''),
  roman: compose(spaced.replace('___', options[0])).roman,
  en,
  options,
  note,
});
export const translate = (en: string, options: string[], note?: string): Exercise => ({
  kind: 'translate',
  en,
  options: options.map((o) => o.replace(/ /g, '')),
  note,
});
export const choice = (question: string, options: string[], note?: string): Exercise => ({ kind: 'choice', question, options, note });

/** The questions of hsk1-uses.txt by lesson slug. The format is described at the top of that file. */
export function parseUses(file: string): Map<string, WordUse[]> {
  const lessons = new Map<string, WordUse[]>();
  let list: WordUse[] = [];
  for (const row of file.split(/\r?\n/)) {
    if (!row.trim() || row.startsWith('//')) continue;
    if (row.startsWith('# ')) {
      lessons.set(row.slice(2).trim(), (list = []));
      continue;
    }
    const [, word, mark, rest] = /^([^\s:>?]+)([:>?]) (.*)$/.exec(row) ?? [];
    if (!word) throw new Error(`Can't read this question: ${row}`);
    const fields = rest.split('|').map((f) => f.trim());
    const joined = (spaced: string) => spaced.replace(/ /g, '');
    // Numbers count as known once their digits are.
    const wordsIn = (...sentences: string[]) => [...new Set(sentences.flatMap((x) => tokens(x).flatMap((t) => (NUMERAL.test(t.word) ? [...t.word] : [t.word]))))].filter((w) => w && w !== BLANK);
    if (mark === ':') {
      const [text, en, others] = fields;
      const wrong = others.split(/\s+/);
      list.push({ word, kind: 'use', prompt: joined(text), hint: en, answer: word, wrong, full: s(text.replace(BLANK, word), en), needs: wordsIn(text, word, ...wrong) });
      continue;
    }
    const line = mark === '>' ? s(fields[0], fields[1]) : null;
    const [right, ...wrong] = fields.slice(line ? 2 : 1);
    const [text, en] = right.split(' = ');
    const said = s(text, en);
    const full = line ? { ...said, text: `${line.text} ${said.text}`, roman: `${line.roman} ${said.roman}`, en: `${line.en} ${en}` } : said;
    list.push({
      word, kind: line ? 'reply' : 'situation', prompt: line?.text ?? fields[0], hint: line?.roman, answer: said.text, wrong: wrong.map(joined), full,
      needs: wordsIn(...(line ? [fields[0]] : []), text, ...wrong),
    });
  }
  return lessons;
}

/** The sentences of hsk1-typing.txt by lesson slug. The format is described at the top of that file. */
export function parseTyping(file: string): Map<string, TypingTask[]> {
  const lessons = new Map<string, TypingTask[]>();
  const sets: Record<string, string> = {};
  let list: TypingTask[] = [];
  const needs = (...sentences: string[]) => [...new Set(sentences.flatMap((x) => tokens(x).flatMap((t) => (NUMERAL.test(t.word) ? [...t.word] : [t.word]))))].filter(Boolean);
  for (const row of file.split(/\r?\n/)) {
    if (!row.trim() || row.startsWith('//')) continue;
    const [mark, rest] = [row[0], row.slice(2).trim()];
    if (mark === '@') {
      const [, name, set] = /^@(\w+) (.*)$/.exec(row)!;
      sets[name] = set;
    } else if (mark === '#') lessons.set(rest, (list = []));
    else {
      // Patterns have bars of their own, so only the first ones split the row.
      const fields = new RegExp(`^${'(.*?) \\| '.repeat(mark === '?' ? 2 : 1)}(.*?)(?: \\| (.*))?$`).exec(rest);
      if (!fields || !'=?'.includes(mark)) throw new Error(`Can't read this sentence: ${row}`);
      if (mark === '=') {
        const [, en, text, accept = text] = fields;
        list.push({ kind: 'type', prompt: en, full: s(text, en.replace(/ \(.*\)$/, '')), accept: patternSource(accept, sets), needs: needs(text) });
      } else {
        const [, asked, en, answer, accept] = fields;
        const [text, means] = answer.split(' = ');
        const question = s(asked, en);
        list.push({ kind: 'free', prompt: question.text, hint: `${question.roman} · “${en}”`, full: s(text, means), accept: patternSource(accept, sets), needs: needs(asked, text) });
      }
    }
  }
  return lessons;
}

/** "你 叫" → lesson words, with pinyin and meaning from the HSK list. */
const lessonWords = (list: string): CourseWord[] =>
  list
    .split(/\s+/)
    .filter(Boolean)
    .map((text) => ({ text, roman: WORDS[text][0], en: WORDS[text][1] }));

type LessonDef = Omit<CourseLesson, 'id' | 'slug' | 'review' | 'words'> & { words?: string; review?: boolean };

export const lesson = (slug: string, { words = '', ...def }: LessonDef): CourseLesson => ({
  id: lessonId(slug),
  slug,
  review: false,
  ...def,
  words: lessonWords(words),
});
export const unit = (slug: string, title: string, summary: string, lessons: CourseLesson[]): Omit<CourseUnit, 'level'> => ({ slug, title, summary, lessons });
