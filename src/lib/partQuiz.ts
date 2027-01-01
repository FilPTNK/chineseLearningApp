import { t } from './i18n';
import { BLANK, unitOfLesson, wordItem, type Course, type CourseLesson, type Exercise, type Sentence, type WordUse } from './course';
import { buildPatternQuestion, exerciseQuestion, isTyped, orderQuestion, sentenceItem, typingQuestion, useQuestion, wordsOf } from './courseQuiz';
import { clashes, soundOf, soundsAlike } from './clashes';
import type { HangulItem } from './hangul';
import type { MatchPair, Question, QuestionKind } from './hangulQuiz';
import { canPractise, CREDIT_GRACE_MS, grammarPart, lessonParts, practiceByPart, wordsAfter, type LessonPart, type PartResult } from './lessonParts';
import { isKorean, showsWord } from './koreanWords';
import { RADICAL_LIST, radicalsAlike } from './radicalScenes';
import { shuffle, type Random } from './random';
import { isDue, type Card } from './srs';
import { LESSON_SOUNDS, soundQuestion } from './sounds';
import { charNote } from './wordScenes';
import { missingPart, practisesWriting, wholeWord } from './writing';

/**
 * Questions for one part of a split lesson (see lessonParts.ts). Every new word is asked three times in
 * the part that teaches it, each time harder: its meaning, its sound, then finding it from its meaning. The words
 * of the part before come back once each, older ones at growing distances, and the last part asks all of them.
 * Where the lessons have questions that use a word (`uses`, HSK 1), the third one is such a question, and so are many
 * about words that come back: about four in ten questions are then about a sentence or a moment, not a lone word.
 * With recordings, Unit 1 also asks a few syllables of its words by ear (`sound`), never graded as words.
 * New radicals are asked too: what each means, then which one a picture shows. Later parts bring one back.
 */

type Cards = Record<string, Card>;

/** Options in a multiple-choice question, and how few still make a fair one. */
const OPTIONS = 4;
const MIN_OPTIONS = 3;
const PAIRS = 4;
/** A part has at most this many questions, and is filled up to the usual number while there is something good to ask. */
const MAX_QUESTIONS = 18;
const USUAL_QUESTIONS = 15;
const MIN_QUESTIONS = 10;
/** No word is asked more often than this in one part. */
const ASKS_PER_WORD = 4;
/** Words from before the last part, so a part stays about its own. */
const OLDER_WORDS = 3;
/** Asked again in the next part, then after two more, then after three more. */
const COMES_BACK = [1, 3, 6];
const DUE_WORDS = 2;
/** A unit review with new words of its own also brings back the unit. */
const DUE_IN_REVIEW = 5;
const REVIEW_WORDS = 12;
/** Where writing is practised: how many earlier words are written again in one part. New words always are. */
const WRITTEN_AGAIN = 2;
/** Questions about the new radicals of a part: every one is asked, some twice while there is room. */
const RADICAL_QUESTIONS = 4;
/** Sentences and answers typed in pinyin in one part (HSK 1). */
const TYPED_QUESTIONS = 2;
/** Syllables told apart by ear in one part of the lessons that have them. */
const SOUND_QUESTIONS = 2;

const WORD_KINDS = new Set<QuestionKind>(['meaning', 'read', 'listen', 'pick', 'spell', 'write', 'finish', 'dictate', 'use', 'reply', 'situation']);
/** The word a question is about, or null for sentences and matching. */
export const askedWord = (q: Question) => (WORD_KINDS.has(q.kind) ? q.item.id : null);

/** A sentence without its punctuation, to tell whether two are the same. */
export const sentenceKey = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '');
const sentencesOf = (lesson: CourseLesson): Sentence[] => [...lesson.examples, ...lesson.dialogue];
/** Two-word lines such as 没有。 mean too many things to be asked about (in Korean, one-word lines), and pinyin in the English gives the answer away. */
const usable = (s: Sentence) => wordsOf(s).length >= (isKorean(s.text) ? 2 : 3) && !/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/.test(s.en);
const asks = (s: Sentence) => /[？?]/.test(s.text);
/** What an exercise gives away: its finished sentence, or its answer. */
const answerKey = (e: Exercise) =>
  e.kind === 'fill' ? sentenceKey(e.text.replace(BLANK, e.options[0])) : e.kind === 'conjugate' ? `${e.verb} ${e.ending}` : sentenceKey(e.options[0]);

const isPattern = (id: string) => /^..:lesson:/.test(id);
const weakestFirst = (cards: Cards) => (a: string, b: string) =>
  (cards[a]?.box ?? Infinity) - (cards[b]?.box ?? Infinity) || (cards[a]?.nextDue ?? 0) - (cards[b]?.nextDue ?? 0);

/** Course cards from other lessons that are due, weakest first. */
export function dueElsewhere(cards: Cards, lesson: CourseLesson, now: number): string[] {
  const prefix = lesson.id.slice(0, 3);
  const own = new Set([lesson.id, ...lesson.words.map((w) => prefix + w.text)]);
  return Object.keys(cards)
    .filter((id) => id.startsWith(prefix) && !own.has(id) && isDue(cards[id], now + CREDIT_GRACE_MS))
    .sort(weakestFirst(cards));
}

const TONES = ['\u0304', '\u0301', '\u030c', '\u0300'];
const toneOf = (syllable: string) => TONES.find((t) => syllable.normalize('NFD').includes(t));
const withoutTone = (syllable: string) => syllable.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC').toLowerCase();

/** Each character with its syllable. 儿 joins the one before it (哪儿 is nǎr). */
function syllables(item: HangulItem): { char: string; sound: string }[] {
  const sounds = item.roman.split(' ');
  let chars = [...item.text].filter((c) => c !== ' ');
  if (chars.length !== sounds.length) chars = chars.filter((c) => c !== '儿');
  return chars.length === sounds.length ? chars.map((char, i) => ({ char, sound: sounds[i] })) : [];
}

/** The word's pinyin with the tone of one syllable changed. Skips tones that change in speech (不, 一, 3rd before 3rd) and 喂, which is both wéi and wèi. */
export function toneVariants(item: HangulItem): string[] {
  const list = syllables(item);
  return list.flatMap(({ char, sound }, i) => {
    const tone = toneOf(sound);
    if (!tone || '不一喂'.includes(char)) return [];
    if (tone === TONES[2] && list[i + 1] && toneOf(list[i + 1].sound) === TONES[2]) return [];
    return TONES.filter((t) => t !== tone).map((t) =>
      list.map((s, n) => (n === i ? s.sound.normalize('NFD').replace(tone, t).normalize('NFC') : s.sound)).join(' '),
    );
  });
}

/**
 * Never extra tiles in a sentence: words that could take the place of another without changing the meaning much,
 * or that fit in almost anywhere.
 */
const LOOSE_WORDS = new Set(
  '的 了 吗 呢 吧 们 也 还 都 和 很 太 真 非常 有点儿 一点儿 一些 些 有些 有的 一半 一下 再 不 没有 不要 会 能 可以 想 要 在 正在 是 有 对 好 个 口 两 几 多 多少 半 点 分 块 元 到 见 看 读 听 说 学 叫 喂 大家 爱 喜欢 觉得 知道 认识 这 那 哪 这个 那个 哪个 这些 那些 哪些 它 它们 第 给 上 下 里 外 前 后 边 天 时候 请 请问'.split(' '),
);

const partsIn = (word: string) => new Set([...word].flatMap((c) => [c, ...(charNote(c)?.parts ?? []).map((p) => p.glyph)]));
const looksAlike = (a: string, b: string) => {
  const parts = partsIn(b);
  return [...partsIn(a)].some((p) => parts.has(p));
};

/** Reorders so that at least `gap` other questions stand between two about the same word, moving as little as it can. */
export function spaced(list: Question[], gap: number): Question[] {
  const left = [...list];
  const out: Question[] = [];
  while (left.length) {
    const recent = out.slice(-gap).map(askedWord);
    const counts = new Map<string, number>();
    for (const q of left) {
      const id = askedWord(q);
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const most = Math.max(0, ...counts.values());
    const rivals = [...counts.values()].filter((n) => n === most).length;
    const free = left.filter((q) => !askedWord(q) || !recent.includes(askedWord(q)));
    // When there is only just room left, the word with the most questions has to go now.
    const tight = (most - 1) * (gap + 1) + rivals >= left.length;
    const urgent = tight ? free.find((q) => counts.get(askedWord(q) ?? '') === most) : undefined;
    const next = urgent ?? free[0] ?? left[0];
    out.push(next);
    left.splice(left.indexOf(next), 1);
  }
  return out;
}

/** Puts `extras` evenly between the questions of `base`, never first. */
function interleave(base: Question[], extras: Question[]): Question[] {
  const out = [...base];
  extras.forEach((q, i) => out.splice(Math.max(1, Math.round(((i + 1) * base.length) / (extras.length + 1))) + i, 0, q));
  return out;
}

interface Options {
  cards: Cards;
  /** Whether the device can read the language aloud. */
  listen: boolean;
  /** Whether to ask syllables by ear, with recordings (Unit 1 of Chinese). */
  sounds?: boolean;
  now?: number;
  random?: Random;
}

export function buildPartQuiz(course: Course, lesson: CourseLesson, part: LessonPart, { cards, listen, sounds = false, now = Date.now(), random = Math.random }: Options): Question[] {
  const mix = <T,>(list: readonly T[]) => shuffle(list, random);
  const itemsOf = (l: CourseLesson) => l.words.map((w) => wordItem(course.wordId, w));
  const unit = unitOfLesson(course, lesson);
  const unitItems = unit.lessons.flatMap(itemsOf);
  const own = lesson.review && part.kind !== 'words' ? unitItems : itemsOf(lesson);
  const fresh = part.kind === 'words' ? own.slice(part.from, part.to) : [];
  const met = part.kind === 'words' ? own.slice(0, part.from) : own;
  const untaught = new Set(wordsAfter(lesson, part).map(course.wordId));

  const before = course.lessons.slice(0, course.lessons.indexOf(lesson));
  const isOwn = new Set(own.map((i) => i.id));
  const elsewhere = course.items.filter((i) => !isOwn.has(i.id));
  /** Words the learner has seen, so they may stand as wrong answers. Unseen ones only help out when there are too few. */
  const learned = [...met, ...elsewhere.filter((i) => cards[i.id])];
  const unseen = before.flatMap(itemsOf).filter((i) => !cards[i.id] && !isOwn.has(i.id));
  /** Radicals shown so far in this lesson. They have no English meaning, so they are only read or told apart. */
  const radicals = (lesson.radicals ?? [])
    .filter((r) => r.before < part.to && ![...untaught].includes(course.wordId(r.radical.glyph)))
    .map(({ radical }): HangulItem => ({ id: `radical:${radical.id}`, text: radical.glyph, roman: radical.pinyin, sound: '', say: radical.glyph }));

  type RadicalInfo = Pick<(typeof RADICAL_LIST)[number], 'id' | 'glyph' | 'pinyin' | 'meaning'>;
  const taughtRadicals = (lesson.radicals ?? []).filter((r) => r.before < part.to);
  const seenRadicals: RadicalInfo[] = [...before.flatMap((l) => l.radicals ?? []), ...taughtRadicals].map((r) => r.radical);

  /** What a radical means, or with `picture`, which radical its picture shows. Radicals not met yet only fill in. */
  function radicalQuestion(radical: RadicalInfo, picture: boolean): Question {
    const wrong: RadicalInfo[] = [];
    for (const other of [...mix(seenRadicals), ...mix(RADICAL_LIST)])
      if (wrong.length < OPTIONS - 1 && ![radical, ...wrong].some((r) => radicalsAlike(r, other))) wrong.push(other);
    const shown = (r: RadicalInfo) => (picture ? r.glyph : r.meaning);
    return {
      kind: 'radical',
      item: { id: `radical:${radical.id}`, text: radical.glyph, roman: radical.pinyin, meaning: radical.meaning, sound: '', say: radical.glyph },
      picture: picture ? radical.id : undefined,
      answer: shown(radical),
      options: mix([radical, ...wrong].map(shown)),
    };
  }

  // ---- Questions about words

  /** Wrong answers for a word: `tiers` in order of preference, none of them right as well. */
  function wrongWords(item: HangulItem, tiers: HangulItem[][], rejected: (other: HangulItem, loose: boolean) => boolean): HangulItem[] {
    const picked: HangulItem[] = [];
    const take = (list: HangulItem[], enough: number, loose = false) => {
      for (const other of mix(list)) {
        if (picked.length >= enough) return;
        if (other.id !== item.id && !untaught.has(other.id) && !picked.some((p) => p.id === other.id) && !rejected(other, loose)) picked.push(other);
      }
    };
    for (const tier of tiers) take(tier, OPTIONS - 1);
    take(unseen, MIN_OPTIONS - 1);
    take(radicals, MIN_OPTIONS - 1);
    for (const tier of tiers) take(tier, MIN_OPTIONS - 1, true);
    return picked;
  }

  /** Two characters that don't belong in the word, nor sound like one that does. */
  function extraTiles(item: HangulItem): Set<string> {
    const sounds = new Set(syllables(item).map((s) => withoutTone(s.sound)));
    const extra = new Set<string>();
    for (const other of [...mix([...fresh, ...learned]), ...mix(unseen), ...mix(radicals)])
      for (const { char, sound } of mix(syllables(other)))
        if (extra.size < 2 && !item.text.includes(char) && !sounds.has(withoutTone(sound))) extra.add(char);
    return extra;
  }

  function wordQuestion(item: HangulItem, kind: QuestionKind): Question {
    if (kind === 'meaning') {
      const wrong: string[] = [];
      for (const loose of [false, true]) {
        for (const other of [...mix(unitItems), ...mix(elsewhere)]) {
          if (wrong.length >= (loose ? MIN_OPTIONS : OPTIONS) - 1) break;
          if (!clashes(item, other, loose) && !wrong.includes(other.meaning!)) wrong.push(other.meaning!);
        }
      }
      return { kind, item, answer: item.meaning!, options: mix([item.meaning!, ...wrong]) };
    }
    if (kind === 'read') {
      const wrong = mix(toneVariants(item)).slice(0, 2);
      const sameLength = (o: HangulItem) => o.roman.split(' ').length === item.roman.split(' ').length;
      const others = [...mix(unitItems.filter(sameLength)), ...mix(unitItems), ...mix(elsewhere)].map((o) => o.roman);
      for (const roman of others) {
        if (wrong.length === OPTIONS - 1) break;
        if (![item.roman, ...wrong].some((r) => soundOf(r) === soundOf(roman))) wrong.push(roman);
      }
      return { kind, item, hint: item.meaning, answer: item.roman, options: mix([item.roman, ...wrong]) };
    }
    if (kind === 'write' || kind === 'finish' || kind === 'dictate') {
      const cells = (kind === 'finish' && missingPart(item.text)) || wholeWord(item.text);
      return { kind, item, answer: item.text, options: [], cells, fallback: wordQuestion(item, kind === 'dictate' ? 'listen' : 'pick') };
    }
    if (kind === 'spell') {
      const extra = extraTiles(item);
      return {
        kind,
        item,
        answer: item.text,
        word: { word: item.text, roman: item.roman, meaning: item.meaning! },
        options: mix([...item.text, ...extra]),
      };
    }
    const length = [...item.text].length;
    const pool = [...fresh, ...learned].filter((o) => o.id !== item.id);
    const similar = pool.filter((o) => [...o.text].length === length && looksAlike(o.text, item.text));
    // Words as long as this one first: otherwise counting syllables is enough.
    const sameLength = (o: HangulItem) => [...o.text].length === length;
    const tiers = [kind === 'pick' && !fresh.includes(item) ? similar : fresh.filter(sameLength), pool.filter(sameLength), fresh, pool];
    const wrong = wrongWords(item, tiers, (o, loose) => clashes(item, o, loose) || (kind === 'listen' && soundsAlike(item, o)));
    return { kind, item, answer: item.text, options: mix([item.text, ...wrong.map((o) => o.text)]) };
  }

  // ---- Questions that use a word (HSK 1)

  /** Not taught yet: the rest of this lesson, and the lessons after it in the unit. */
  const ahead = new Set([...wordsAfter(lesson, part), ...unit.lessons.slice(unit.lessons.indexOf(lesson) + 1).flatMap((l) => l.words).map((w) => w.text)]);
  const usesOf = new Map<string, WordUse[]>();
  for (const use of course.lessons.flatMap((l) => l.uses ?? []))
    if (!use.needs.some((w) => ahead.has(w))) usesOf.set(course.wordId(use.word), [...(usesOf.get(course.wordId(use.word)) ?? []), use]);
  /** Whether this unit has them. */
  const applies = unit.lessons.some((l) => l.uses);
  /** The word in a sentence or a moment, or null when there is nothing left to ask. */
  function putToUse(item: HangulItem): Question | null {
    const free = (usesOf.get(item.id) ?? []).filter((u) => !asked.get(item.id)?.has(u.kind) && !used.has(sentenceKey(u.full.text)));
    const use = mix(free)[0];
    if (!use) return null;
    used.add(sentenceKey(use.full.text));
    note(item.id, use.kind);
    return useQuestion(item, use, random);
  }
  /** Words that come back are put to use every other time, so they are still remembered from their meaning too. */
  const sometimesUsed = (item: HangulItem, other: (item: HangulItem) => Question) => (random() < 0.5 && putToUse(item)) || other(item);
  /** Adds up to two tiles that don't belong in the sentence, so it can't be put together without understanding it. */
  function withExtraTiles(q: Question): Question {
    if (!applies || !q.pieces) return q;
    const pieces = q.pieces;
    const own = pieces.flatMap((p) => course.items.find((i) => i.text === p) ?? []);
    const extra: HangulItem[] = [];
    for (const other of mix([...fresh, ...learned]))
      if (extra.length < 2 && !LOOSE_WORDS.has(other.text) && !pieces.some((p) => p.includes(other.text) || other.text.includes(p)) && ![...own, ...extra].some((o) => clashes(o, other) || soundsAlike(o, other)))
        extra.push(other);
    return { ...q, options: mix([...q.options, ...extra.map((e) => e.text)]) };
  }

  /** Kinds each word was asked in so far, so a top-up asks something new. */
  const asked = new Map<string, Set<QuestionKind>>();
  const note = (id: string, kind: QuestionKind) => asked.set(id, (asked.get(id) ?? new Set()).add(kind));
  const ask = (item: HangulItem, kind: QuestionKind): Question => {
    note(item.id, kind);
    return wordQuestion(item, kind);
  };
  const canSpell = (item: HangulItem) => [...item.text].length > 1 && !item.text.includes(' ') && extraTiles(item).size === 2;
  /** Find or build the word from its meaning. */
  const recall = (item: HangulItem) => ask(item, canSpell(item) && random() < 0.6 ? 'spell' : 'pick');
  const byHand = practisesWriting(unit);
  let writtenAgain = byHand ? WRITTEN_AGAIN : 0;
  /** The hardest question about a new word: write it where writing is practised, else find it. */
  const produce = (item: HangulItem) => {
    if (!byHand) return ask(item, 'pick');
    const clear = !course.items.some((o) => o.id !== item.id && soundsAlike(item, o));
    return ask(item, listen && clear && random() < 0.4 ? 'dictate' : 'write');
  };
  /** An earlier word written again, only its last part when it has one. Missed words go first. */
  const writeAgain = (item: HangulItem) => {
    writtenAgain--;
    return ask(item, missingPart(item.text) ? 'finish' : 'write');
  };
  /** Easy kinds for weak words, recall for strong ones. */
  const askByBox = (item: HangulItem) =>
    (cards[item.id]?.box ?? 1) >= 3 ? recall(item) : ask(item, mix<QuestionKind>(listen ? ['meaning', 'read', 'listen'] : ['meaning', 'read'])[0]);
  const hearOrRead = (item: HangulItem, i: number) => ask(item, listen && i % 2 === 0 ? 'listen' : 'read');

  function matchQuestion(tiers: HangulItem[][]): Question {
    const picked: HangulItem[] = [];
    const short = (item: HangulItem) => item.meaning!.split(';')[0].trim();
    const take = (list: HangulItem[], enough: number, loose = false) => {
      for (const item of list) {
        if (picked.length >= enough) return;
        if (!picked.some((p) => clashes(p, item, loose) || short(p).toLowerCase() === short(item).toLowerCase())) picked.push(item);
      }
    };
    for (const tier of tiers) take(mix(tier), PAIRS);
    take(mix(unseen), MIN_OPTIONS);
    for (const tier of tiers) take(mix(tier), MIN_OPTIONS, true);
    for (const { id } of picked) note(id, 'match');
    const pairs: MatchPair[] = mix(picked).map((i) => ({ id: i.id, text: i.text, meaning: short(i) }));
    return { kind: 'match', item: picked[0], answer: 'matched', pairs, options: mix(pairs.map((p) => p.meaning)) };
  }

  // ---- Questions about sentences

  /** Sentences already in this part, as a question or as the answer of a written exercise. */
  const used = new Set<string>();
  const unused = (list: Sentence[]) => list.filter((s) => !used.has(sentenceKey(s.text)));
  const sameSentence = (a: Sentence, b: Sentence) => a.en.toLowerCase() === b.en.toLowerCase() || soundOf(a.roman ?? a.text) === soundOf(b.roman ?? b.text);
  /** Wrong sentences from `pool`, or from `more` when that gives other questions next to a question. */
  const others = (sentence: Sentence, pool: Sentence[], more: Sentence[] = []) => {
    const picked: Sentence[] = [];
    const candidates = mix(pool);
    const alike = (s: Sentence) => usable(s) && asks(s) === asks(sentence);
    for (const s of [...candidates.filter(alike), ...mix(more).filter(alike), ...candidates.filter(usable), ...candidates]) {
      if (picked.length === OPTIONS - 1) break;
      if (![sentence, ...picked].some((p) => sameSentence(p, s))) picked.push(s);
    }
    return picked;
  };
  const soFar = unit.lessons.slice(0, unit.lessons.indexOf(lesson)).flatMap(sentencesOf);

  /** Hear a sentence (or read it, with its pinyin) and pick what it means. */
  function hear(sentence: Sentence, aloud: boolean): Question {
    used.add(sentenceKey(sentence.text));
    const pool = lesson.review ? soFar : sentencesOf(lesson);
    let wrong = others(sentence, pool, soFar);
    if (wrong.length < MIN_OPTIONS - 1) wrong = others(sentence, unit.lessons.flatMap(sentencesOf));
    return {
      kind: 'hear',
      written: !aloud,
      item: sentenceItem(lesson, sentence),
      answer: sentence.en,
      options: mix([sentence.en, ...wrong.map((s) => s.en)]),
      full: sentence,
    };
  }
  /** See what a sentence means, pick the sentence. */
  function translate(sentence: Sentence): Question {
    used.add(sentenceKey(sentence.text));
    let wrong = others(sentence, sentencesOf(lesson), soFar);
    if (wrong.length < MIN_OPTIONS - 1) wrong = others(sentence, [...sentencesOf(lesson), ...soFar]);
    return {
      kind: 'translate',
      item: sentenceItem(lesson, sentence),
      prompt: sentence.en,
      answer: sentence.text,
      options: mix([sentence.text, ...wrong.map((s) => s.text)]),
      full: sentence,
    };
  }

  /**
   * Sentence questions from `pools`, best pool first. Few sentences can be put in order, so those are picked
   * first; what can't be made is replaced with sentences to understand, while there are any left.
   */
  function sentenceQuestions(pools: Sentence[][], plan: { hear: number; order: number; translate: number }, aloud = listen) {
    const list = pools.flatMap((pool) => mix(pool)).filter(usable);
    const ordered: Question[] = [];
    for (const sentence of list) {
      if (ordered.length === plan.order) break;
      const q = unused([sentence]).length ? orderQuestion(course, lesson, sentence, random) : null;
      if (!q) continue;
      used.add(sentenceKey(sentence.text));
      ordered.push(withExtraTiles(q));
    }
    const missing = plan.order - ordered.length;
    const read: Question[] = [];
    const heard = plan.hear + missing;
    for (let i = 0; i < heard + plan.translate; i++) {
      const [sentence] = unused(list);
      if (!sentence) break;
      read.push(i < plan.translate ? translate(sentence) : hear(sentence, aloud));
    }
    return { ordered, read };
  }

  /**
   * Something to type at the end of a part: a sentence to write, and with more room also a question to answer
   * freely. This lesson's come first, those with a new word before the others, then those of the lessons before.
   */
  function typing(count: number): Question[] {
    const isNew = new Set(fresh.map((i) => i.text));
    const open = (l: CourseLesson) => mix((l.typing ?? []).filter((t) => !t.needs.some((w) => ahead.has(w)) && !used.has(sentenceKey(t.full.text))).map((task) => ({ l, task })));
    const earlier = before.filter((l) => unit.lessons.includes(l) || cards[l.id]);
    const own = open(lesson);
    const list = [...own.filter((t) => t.task.needs.some((w) => isNew.has(w))), ...own, ...mix(earlier.flatMap(open))];
    const first = list.find((t) => t.task.kind === 'type');
    const second = list.find((t) => t.task.kind === 'free' && t.task.full.text !== first?.task.full.text);
    // Short lessons have room for one: now a sentence, now an answer.
    const chosen = count === 1 && lesson.words.length <= 3 && second && random() < 0.5 ? [second] : [first, second];
    return chosen.slice(0, count).flatMap((t) => {
      if (!t) return [];
      used.add(sentenceKey(t.task.full.text));
      return [typingQuestion(t.l, t.task)];
    });
  }

  const practice = (from: CourseLesson, exercise: Exercise) => {
    used.add(answerKey(exercise));
    return exerciseQuestion(from, exercise, random);
  };
  const isUsed = (exercise: Exercise) => used.has(answerKey(exercise));

  // ---- Old words

  /** Cards from earlier lessons: what is due, at most one of them a pattern, then the words of the lessons just before. */
  function fromBefore(count: number): Question[] {
    const picked: Question[] = [];
    let pattern = false;
    for (const id of dueElsewhere(cards, lesson, now)) {
      if (picked.length === count) return picked;
      if (isPattern(id)) {
        const home = before.find((l) => l.id === id);
        if (pattern || !home) continue;
        const q = buildPatternQuestion(course, home, random);
        const key = q.full && sentenceKey(q.full.text);
        if (key && used.has(key)) continue;
        if (key) used.add(key);
        picked.push(q);
        pattern = true;
      } else {
        const item = course.items.find((i) => i.id === id);
        if (item) picked.push(sometimesUsed(item, askByBox));
      }
    }
    for (const home of [...before].reverse()) {
      const words = mix(itemsOf(home)).filter((i) => cards[i.id] && !asked.has(i.id)).sort((a, b) => cards[a.id].box - cards[b.id].box);
      picked.push(...words.slice(0, count - picked.length).map(askByBox));
      if (picked.length === count) break;
    }
    return picked;
  }

  /** More questions for a part that is short of them, up to `count`. */
  function topUp(count: number): { extra: Question[]; late: Question[] } {
    const extra: Question[] = [];
    /** Fourth questions about the new words, for the second half of the part. */
    const late: Question[] = [];
    const full = () => extra.length + late.length >= count;
    const more = (words: HangulItem[], cap: number, list = extra) => {
      const kinds: QuestionKind[] = listen ? ['spell', 'listen', 'read', 'meaning', 'pick'] : ['spell', 'read', 'meaning', 'pick'];
      for (const kind of kinds)
        for (const item of mix(words)) {
          const done = asked.get(item.id);
          if (full() || (kind === 'spell' && !canSpell(item)) || done?.has(kind) || (done?.size ?? 0) >= cap) continue;
          list.push(ask(item, kind));
        }
    };
    if (part.kind !== 'words' || part.number >= grammarPart(lesson))
      for (const exercise of mix(lesson.practice))
        if (!full() && !isUsed(exercise) && !practised.has(exercise) && canPractise(lesson, part, exercise)) extra.push(practice(lesson, exercise));
    // One more look at each word, then words from earlier lessons, then more of the same.
    more(met, 2);
    more(fresh, ASKS_PER_WORD, late);
    for (const item of [...mix(learned), ...mix(unseen)]) if (!full() && !asked.has(item.id)) extra.push(askByBox(item));
    more(met, ASKS_PER_WORD);
    // The first lessons have no other words yet: read the radicals just shown, then find them by their sound.
    for (const item of mix(radicals)) if (!full()) extra.push(ask(item, 'read'));
    for (const item of mix(radicals)) if (!full() && radicals.length + fresh.length + met.length >= MIN_OPTIONS) extra.push(findRadical(item));
    // Still short, as in the second lesson: ask the few earlier words in another way.
    more(learned, 2);
    return { extra, late };
  }
  function findRadical(item: HangulItem): Question {
    const wrong: string[] = [];
    for (const other of [...mix(radicals), ...mix([...fresh, ...met])])
      if (wrong.length < OPTIONS - 1 && soundOf(other.roman) !== soundOf(item.roman) && !wrong.includes(other.text)) wrong.push(other.text);
    return { kind: 'choice', item, prompt: t('Which one is read {0}?', item.roman), answer: item.text, options: mix([item.text, ...wrong]), full: { text: item.text, en: '' } };
  }
  const practised = new Set<Exercise>();
  const allPractice = (list = lesson.practice) =>
    list.map((exercise) => {
      practised.add(exercise);
      return practice(lesson, exercise);
    });

  if (part.kind === 'words') {
    const parts = lessonParts(own.length);
    const isLast = part.number === parts.length;
    const hasPattern = part.number >= grammarPart(lesson);
    const taughtAgo = (item: HangulItem) => part.number - parts.find((p) => own.indexOf(item) < p.to)!.number;
    const missed = (item: HangulItem) => cards[item.id]?.box === 1;

    // Each round has its own order, so the answer can't be guessed from the one before.
    // Where words are put to use, that comes last. Writing a character shows its pinyin, so it takes the place of reading.
    const written = allPractice(practiceByPart(lesson)[part.number - 1]);
    const third = new Map(applies ? fresh.map((i) => [i.id, putToUse(i)]) : []);
    const second = (item: HangulItem, i: number) => (byHand && third.get(item.id) ? produce(item) : hearOrRead(item, i));
    const rounds = [fresh.map((i) => ask(i, 'meaning')), mix(fresh.map(second)), mix(fresh.map((i) => third.get(i.id) ?? produce(i)))];
    const core = rounds.flat();

    // Words of this lesson that come back: all of the part before, and older ones that were missed or whose turn it is.
    const older = mix(met.filter((i) => taughtAgo(i) > 1)).sort((a, b) => Number(missed(b)) - Number(missed(a)));
    let back = [...met.filter((i) => taughtAgo(i) === 1), ...(isLast ? older : older.filter((i) => missed(i) || COMES_BACK.includes(taughtAgo(i))).slice(0, OLDER_WORDS))];
    // Filling a word into a sentence is remembering it, too.
    const filled = new Set(written.map((q) => (q.kind === 'fill' ? q.answer : '')));
    back = back.filter((i) => missed(i) || !filled.has(i.text));

    const wanted = { due: Math.min(lesson.review ? DUE_IN_REVIEW : DUE_WORDS, elsewhere.filter((i) => cards[i.id]).length), sentences: 1, typed: unit.lessons.some((l) => l.typing) ? 1 : 0 };
    const newRadicals = taughtRadicals.filter((r) => r.before >= part.from).map((r) => r.radical);
    const oldRadicals = taughtRadicals.filter((r) => r.before < part.from).map((r) => r.radical);
    const namedRadicals = newRadicals.map((r) => radicalQuestion(r, false));
    let room = MAX_QUESTIONS - core.length - written.length - namedRadicals.length;
    // Pictures only take room that the words coming back don't need.
    const pictures = Math.min(newRadicals.length ? RADICAL_QUESTIONS - newRadicals.length : 1, Math.max(0, room - back.length - wanted.due - wanted.sentences - wanted.typed));
    const picturedRadicals = mix(newRadicals.length ? newRadicals : oldRadicals).slice(0, pictures).map((r) => radicalQuestion(r, true));
    room -= picturedRadicals.length;
    const matches: Question[] = [];
    // When there are too many to ask one by one, four at a time are matched with their meanings: missed ones last.
    while (back.length > room - wanted.due - wanted.sentences - wanted.typed && matches.length < 2 && back.length >= PAIRS) {
      const strong = mix(back.filter((i) => !missed(i)));
      const match = matchQuestion([strong, back, learned]);
      const paired = new Set(match.pairs!.map((p) => p.id));
      back = back.filter((i) => !paired.has(i.id));
      matches.push(match);
      room--;
    }
    const again = mix(back)
      .sort((a, b) => Number(missed(b)) - Number(missed(a)))
      .map((i) => (writtenAgain > 0 ? writeAgain(i) : missed(i) ? askByBox(i) : sometimesUsed(i, recall)));
    room -= again.length;
    const typed = typing(Math.max(0, Math.min(isLast && lesson.words.length > parts.length ? TYPED_QUESTIONS : 1, room)));
    room -= typed.length;
    const due = fromBefore(Math.max(0, Math.min(wanted.due, room - 1)));
    room -= due.length;

    // Sentences made only of words taught so far: to understand first, to put in order once the pattern is known.
    const known = (list: Sentence[]) => list.filter((s) => (s.words ? !s.words.some((w) => untaught.has(course.wordId(w))) : !wordsAfter(lesson, part).some((w) => showsWord(s.text, w))));
    const sentences = [known(lesson.examples), known(lesson.dialogue)];
    const plan = hasPattern ? { order: isLast ? 2 : 1, read: isLast ? 2 : 1 } : { order: 0, read: Math.min(part.number, 2) };
    const goal = Math.max(Math.min(room, plan.order + plan.read), 0);
    const order = Math.min(plan.order, goal);
    const { ordered, read } = sentenceQuestions(sentences, { order, hear: goal - order, translate: 0 }, listen && hasPattern);
    room -= ordered.length + read.length;

    // The syllables of the new words first, then those of the words before.
    const heard = (course.language === 'zh' && sounds && LESSON_SOUNDS[lesson.slug]) || [];
    const groupsOf = (words: HangulItem[]) => mix(heard.filter((h) => words.some((w) => w.text === h.word)).flatMap((h) => h.groups));
    const byEar = [...groupsOf(fresh), ...groupsOf(met)].slice(0, Math.min(SOUND_QUESTIONS, room)).map((group) => soundQuestion(group, random));
    room -= byEar.length;

    let count = MAX_QUESTIONS - room;
    if (!matches.length && count < USUAL_QUESTIONS && fresh.length + learned.length >= MIN_OPTIONS) {
      // New words were asked three times by now, so a match is their fourth.
      const match = matchQuestion([[...fresh, ...met], learned]);
      // Two pairs are no puzzle: the first words of all may mean nearly the same.
      if (match.pairs!.length >= MIN_OPTIONS) {
        matches.push(match);
        count++;
      }
    }
    const enough = lesson.words.length > parts.length ? USUAL_QUESTIONS - 1 : MIN_QUESTIONS;
    // In the shortest parts the typed sentence comes on top: the few words need other questions between them.
    const { extra, late } = topUp(enough - count + (enough === MIN_QUESTIONS ? typed.length : 0));

    // Easy ones first, whole sentences towards the end, the new words spread through all of it.
    const between = [...mix([...namedRadicals, ...again, ...due, ...extra, ...byEar.slice(0, 1)]), ...mix([...byEar.slice(1), ...picturedRadicals, ...matches, ...late, ...written, ...read]), ...ordered];
    return [...spaced(interleave(core, between), 2), ...typed];
  }

  if (part.kind === 'unit') {
    const half = own.filter((_, i) => i % 2 === part.from);
    const words = [...mix(half)].sort((a, b) => weakestFirst(cards)(a.id, b.id)).slice(0, REVIEW_WORDS);
    const kinds: ((item: HangulItem, i: number) => Question)[] = part.from
      ? [hearOrRead, (i) => ask(i, 'pick'), (i) => putToUse(i) ?? ask(i, canSpell(i) ? 'spell' : 'pick')]
      : [(i) => ask(i, 'meaning'), hearOrRead, (i) => putToUse(i) ?? ask(i, 'pick')];
    const questions = mix(words).map((item, i) => kinds[i % 3](item, Math.floor(i / 3)));
    const { read } = sentenceQuestions([soFar], { hear: 2, order: 0, translate: 0 });
    return [...interleave(questions, [read[0], matchQuestion([words]), read[1]].filter(Boolean)), ...typing(1)];
  }

  /** The weakest words of the unit, for its review. */
  const weakest = () => [...mix(own)].sort((a, b) => weakestFirst(cards)(a.id, b.id)).slice(0, 4).map(askByBox);

  if (part.kind === 'pattern') {
    const written = allPractice();
    const examples = unit.lessons.filter((l) => l !== lesson).flatMap((l) => l.examples);
    const { ordered, read } = sentenceQuestions([examples], { hear: 0, order: 2, translate: 2 });
    const words = weakest();
    return [...spaced([...words.slice(0, 2), ...written, ...read, ...words.slice(2), ...ordered], 2), ...typing(TYPED_QUESTIONS)];
  }

  const written = unit.lessons
    .filter((l) => l !== lesson)
    .flatMap((l) => mix(l.practice).slice(0, 1).map((exercise) => ({ l, exercise })));
  const mixed: Question[] = [];
  for (const { l, exercise } of mix(written)) if (mixed.length < 4 && !isUsed(exercise)) mixed.push(practice(l, exercise));
  const { ordered, read } = sentenceQuestions([lesson.dialogue, lesson.examples], { hear: 2, order: 2, translate: 2 });
  return [...spaced([...mix([...weakest(), ...mixed, ...read]), ...ordered], 2), ...typing(TYPED_QUESTIONS)];
}

/**
 * What a finished part says about each card. A new word counts by its last question, which is the hardest; a word
 * learned before counts by its first, when it was really remembered. Whole sentences never grade a word.
 */
export function gradePart(answers: { question: Question; correct: boolean }[], lesson: CourseLesson, isNew: (id: string) => boolean): Pick<PartResult, 'results' | 'sentences'> {
  const grades = new Map<string, boolean>();
  const sentences = { right: 0, total: 0 };
  for (const { question, correct } of answers) {
    if (question.kind === 'match' || question.kind === 'radical' || question.kind === 'sound') continue;
    // A typed sentence of this lesson counts as practice with its pattern; the rest grade nothing.
    if (isTyped(question) && (question.kind === 'free' || question.item.id !== lesson.id)) continue;
    const id = question.item.id;
    const isWord = askedWord(question) !== null;
    if (!isWord && (id === lesson.id || lesson.review)) {
      sentences.total++;
      if (correct) sentences.right++;
    }
    if (id !== lesson.id && (!grades.has(id) || isNew(id))) grades.set(id, correct);
  }
  return { results: [...grades].map(([id, passed]) => ({ id, passed })), sentences };
}
