import { BLANK, unitOfLesson, wordItem, type Course, type CourseLesson, type Exercise, type Sentence, type WordUse } from './course';
import type { HangulItem } from './hangul';
import type { Question } from './hangulQuiz';
import { conjugate, ENDING_NAMES, infinitive, isLongForm, stemOf, type Ending } from './koreanGrammar';
import { clashes, soundsAlike } from './clashes';
import { shuffle, type Random } from './random';
import type { TypingTask } from './typing';

/**
 * Practice questions for the structured courses. Sentence questions grade the lesson's pattern card
 * (the lesson id); meaning questions grade the word's own card.
 *
 * - meaning:   see a word, pick what it means.
 * - fill:      pick what goes in the blank.
 * - conjugate: pick the right form of a verb.
 * - order:     put the words of a sentence in order (tiles, like spell).
 * - translate: see an English sentence, pick the one that means it.
 * - choice:    a question about sounds or rules.
 * - hear:      hear a sentence, pick what it means. Only when the device has a voice.
 */

const OPTIONS = 4;

/** The item a sentence question grades and speaks: the lesson's pattern card. */
export const sentenceItem = (lesson: CourseLesson, sentence: Sentence): HangulItem => ({
  id: lesson.id,
  text: sentence.text,
  roman: '',
  sound: '',
  say: sentence.text,
  meaning: sentence.en,
});

/** Words of a sentence without punctuation. */
export const wordsOf = (sentence: Pick<Sentence, 'text' | 'words'>) =>
  sentence.words ??
  sentence.text
    .replace(/[.?!,]/g, '')
    .split(/\s+/)
    .filter(Boolean);

const unique = (list: string[]) => [...new Set(list)];

/** Believable wrong forms: the ending glued on without its sound rules, or the right rules with another ending. */
/** Endings that look or sound alike, or do a similar job. */
const NEAR_ENDINGS: Ending[][] = [
  ['because', 'since', 'reason', 'but', 'background'],
  ['must', 'may', 'dont', 'noChoice', 'favor', 'tryIt'],
  ['before', 'after', 'when', 'during', 'while', 'interrupted'],
  ['intend', 'purpose', 'decide', 'become'],
  ['honorific', 'guess', 'formalSuggest', 'formalRequest', 'unable'],
  ['if', 'or', 'adverb'],
  ['wow', 'right', 'promise', 'wouldLike', 'casual'],
  ['describe', 'that', 'thatWill', 'noun'],
  ['thatDid', 'that', 'thatWill', 'noun'],
  ['haveDone', 'doing', 'seem', 'can'],
];

/** The ending put straight on the stem: right for some verbs, the usual mistake for the others (춥으면, 살는). */
const BARE: Partial<Record<Ending, string>> = {
  because: '어서', since: '으니까', must: '어야 해요', if: '으면', while: '으면서', when: '을 때', describe: '은', that: '는', thatDid: '은', thatWill: '을',
  promise: '을게요', wouldLike: '을래요?', wow: '네요', background: '는데', favor: '어 주세요', tryIt: '어 보세요', may: '어도 돼요', formalSuggest: '읍시다', formalRequest: '으십시오',
};

export function wrongForms(verb: string, ending: Ending): string[] {
  const stem = stemOf(verb);
  const other = (e: Ending) => conjugate(verb, e);
  const guesses: Partial<Record<Ending, string[]>> = {
    polite: [stem + '어요', stem + '아요', stem + '요', other('past')],
    past: [stem + '었어요', stem + '았어요', other('polite'), other('future')],
    formal: [stem + '습니다', stem + '니다', other('polite'), other('past')],
    formalQuestion: [stem + '습니까?', stem + '니까?', other('formal'), other('polite') + '?'],
    want: [infinitive(verb) + ' 싶어요', stem + '지 싶어요', other('not'), other('future')],
    request: [stem + '으세요', stem + '세요', other('polite'), other('suggest')],
    suggest: [stem + '을까요?', stem + '까요?', other('future'), other('request')],
    future: [stem + '을 거예요', stem + ' 거예요', other('past'), other('suggest')],
    can: [stem + '을 수 있어요', stem + ' 수 있어요', other('cannot'), other('future')],
    cannot: [stem + '을 수 없어요', stem + ' 수 없어요', other('can'), other('not')],
    not: [stem + '지 안아요', infinitive(verb) + '지 않아요', other('polite'), other('cannot')],
    and: [infinitive(verb) + '고', stem + '지만', other('polite'), stem + '서'],
    but: [infinitive(verb) + '지만', stem + '고', other('polite'), stem + '지마'],
  };
  const answer = conjugate(verb, ending);
  // Endings of the later units: the ending on a stem that should have changed, then other endings, the ones easily mixed up first.
  const near = NEAR_ENDINGS.find((set) => set.includes(ending)) ?? [];
  const mixed = () => [...(BARE[ending] ? [stem + BARE[ending]] : []), ...near.filter((e) => e !== ending).map(other), other('polite'), other('and'), other('past')];
  return unique(guesses[ending] ?? mixed()).filter((form) => form !== answer && form.length > 0 && !isLongForm(verb, form));
}

export function exerciseQuestion(lesson: CourseLesson, exercise: Exercise, random: Random = Math.random): Question {
  if (exercise.kind === 'conjugate') {
    const answer = conjugate(exercise.verb, exercise.ending);
    const full = { text: answer, en: exercise.en };
    return {
      kind: 'conjugate',
      item: sentenceItem(lesson, full),
      prompt: exercise.verb,
      hint: ENDING_NAMES[exercise.ending],
      answer,
      options: shuffle([answer, ...shuffle(wrongForms(exercise.verb, exercise.ending), random).slice(0, OPTIONS - 1)], random),
      full,
    };
  }
  const answer = exercise.options[0];
  if (exercise.kind === 'choice') {
    const full = { text: answer, en: '' };
    return { kind: 'choice', item: sentenceItem(lesson, full), prompt: exercise.question, answer, options: shuffle(exercise.options, random), full, note: exercise.note };
  }
  const options = shuffle(unique(exercise.options), random);
  if (exercise.kind === 'fill') {
    const full = { text: exercise.text.replace(BLANK, answer), en: exercise.en, roman: exercise.roman };
    return { kind: 'fill', item: sentenceItem(lesson, full), prompt: exercise.text, hint: exercise.en, answer, options, full, note: exercise.note };
  }
  const full = { text: answer, en: exercise.en };
  return { kind: 'translate', item: sentenceItem(lesson, full), prompt: exercise.en, answer, options, full, note: exercise.note };
}

/** A time word may go before or after the subject (今天我… / 我今天…), so both orders are right. */
const TIME = new Set(['今天', '明天', '昨天', '现在', '今年', '明年', '去年', '早上', '上午', '中午', '下午', '晚上', '早饭', '午饭', '晚饭', '这个星期', '下个星期', '上个星期']);
/** Only a person can trade places with the time: 几 in 今天几月几号 can't. */
const PERSON = new Set(['我', '你', '您', '他', '她', '我们', '你们', '他们', '她们', '大家', '爸爸', '妈妈', '老师', '经理', '大明', '小林', '小张']);
function swapTime(pieces: string[]): string[] {
  for (const length of [1, 2, 3]) {
    const [first, afterTime] = [pieces.slice(0, length).join(''), pieces[length]];
    if (TIME.has(first) && PERSON.has(afterTime)) return [[afterTime, first, ...pieces.slice(length + 1)].join('')];
    const afterPerson = pieces.slice(1, 1 + length).join('');
    if (PERSON.has(pieces[0]) && TIME.has(afterPerson)) return [[afterPerson, pieces[0], ...pieces.slice(1 + length)].join('')];
  }
  return [];
}

/** Put a sentence's words in order. Only for sentences of three to seven words. */
export function orderQuestion(course: Course, lesson: CourseLesson, sentence: Sentence, random: Random = Math.random): Question | null {
  const pieces = wordsOf(sentence);
  const joiner = course.language === 'zh' ? '' : ' ';
  if (pieces.length < 3 || pieces.length > 7) return null;
  // Chinese: skip lists and "A 和 B", which read just as well in another order, and two sentences in one.
  if (course.language === 'zh' && (/[、，]|[。？！]./.test(sentence.text) || pieces.includes('和') || new Set(pieces).size < 3)) return null;
  // Make sure the tiles don't start out in the right order.
  let options = shuffle(pieces, random);
  for (let tries = 0; tries < 5 && options.join(joiner) === pieces.join(joiner); tries++) options = shuffle(pieces, random);
  return { kind: 'order', item: sentenceItem(lesson, sentence), prompt: sentence.en, answer: pieces.join(joiner), pieces, options, full: sentence, accept: course.language === 'zh' ? swapTime(pieces) : undefined };
}

/** A word in a sentence or a moment (hsk1-uses.txt). */
export const useQuestion = (item: HangulItem, use: WordUse, random: Random = Math.random): Question => ({
  kind: use.kind,
  item,
  prompt: use.prompt,
  hint: use.hint,
  answer: use.answer,
  options: shuffle([use.answer, ...use.wrong], random),
  full: use.full,
});

/** A sentence or an answer to type in pinyin. It grades no card: a slip on the keyboard is not a forgotten word. */
export const typingQuestion = (lesson: CourseLesson, task: TypingTask): Question => ({
  kind: task.kind,
  item: sentenceItem(lesson, task.full),
  prompt: task.prompt,
  hint: task.hint,
  answer: task.full.text,
  options: [],
  full: task.full,
  fits: task.accept,
});
export const isTyped = (question: Pick<Question, 'kind'>) => question.kind === 'type' || question.kind === 'free';

/** Hear a sentence, pick its meaning from the lesson's other sentences. */
export function hearQuestion(lesson: CourseLesson, sentence: Sentence, pool: Sentence[], random: Random = Math.random): Question {
  const others = unique(shuffle(pool, random).map((s) => s.en)).filter((en) => en !== sentence.en);
  return {
    kind: 'hear',
    item: sentenceItem(lesson, sentence),
    answer: sentence.en,
    options: shuffle([sentence.en, ...others.slice(0, OPTIONS - 1)], random),
    full: sentence,
  };
}

/** See a word, pick its meaning. Wrong meanings come from the same unit first; `avoid` leaves out ones that fit too. */
export function meaningQuestion(course: Course, item: HangulItem, pool: HangulItem[], random: Random = Math.random, avoid?: (other: HangulItem) => boolean): Question {
  const answer = item.meaning ?? item.roman;
  const wrong: string[] = [];
  for (const candidates of [shuffle(pool, random), shuffle(course.items, random)]) {
    for (const other of candidates) {
      if (wrong.length === OPTIONS - 1) break;
      const meaning = other.meaning;
      if (!meaning || meaning === answer || wrong.includes(meaning) || avoid?.(other)) continue;
      wrong.push(meaning);
    }
  }
  return { kind: 'meaning', item, answer, options: shuffle([answer, ...wrong], random) };
}

const sentencesOf = (lesson: CourseLesson): Sentence[] => [...lesson.examples, ...lesson.dialogue.map(({ who: _, ...sentence }) => sentence)];

const unitWords = (course: Course, lesson: CourseLesson) =>
  unitOfLesson(course, lesson).lessons.flatMap((l) => l.words).map((w) => wordItem(course.wordId, w));

/** See a Chinese word, pick its pinyin. */
export function readQuestion(item: HangulItem, pool: HangulItem[], random: Random = Math.random): Question {
  const others = unique(shuffle(pool, random).map((i) => i.roman)).filter((r) => r !== item.roman);
  return { kind: 'read', item, answer: item.roman, options: shuffle([item.roman, ...others.slice(0, OPTIONS - 1)], random) };
}

/** How many words each Chinese lesson quiz asks to read aloud in pinyin. */
export const READS_PER_LESSON = 3;

/** How many words each lesson quiz checks before the grammar questions. */
export const MEANINGS_PER_LESSON = 5;

/**
 * A lesson quiz: a few word meanings first, then the lesson's own practice, two sentences to put
 * in order and, with a Korean voice, two sentences to understand by ear. Review lessons draw
 * their words from the whole unit.
 */
export function buildLessonQuiz(course: Course, lesson: CourseLesson, { listen, random = Math.random }: { listen: boolean; random?: Random }): Question[] {
  const pool = unitWords(course, lesson);
  const own = shuffle(lesson.review ? pool : lesson.words.map((w) => wordItem(course.wordId, w)), random);
  const meanings = own.slice(0, MEANINGS_PER_LESSON).map((item) => meaningQuestion(course, item, pool, random));
  // Hangul readers sound words out; characters give no such help, so Chinese also checks pinyin.
  const reads = course.language === 'zh' ? own.slice(-READS_PER_LESSON).map((item) => readQuestion(item, pool, random)) : [];
  const practice = lesson.practice.map((exercise) => exerciseQuestion(lesson, exercise, random));
  const ordered = shuffle(sentencesOf(lesson), random)
    .map((sentence) => orderQuestion(course, lesson, sentence, random))
    .filter((q): q is Question => q !== null)
    .slice(0, 2);
  const sentences = sentencesOf(lesson);
  const heard = listen
    ? shuffle(sentences, random)
        .slice(0, 2)
        .map((sentence) => hearQuestion(lesson, sentence, sentences, random))
    : [];
  return [...meanings, ...shuffle([...reads, ...practice, ...ordered, ...heard], random)];
}

/** One question for a lesson's pattern card in review: any of its practice, or one of its examples to order. */
export function buildPatternQuestion(course: Course, lesson: CourseLesson, random: Random = Math.random): Question {
  const options = [
    ...lesson.practice.map((exercise) => () => exerciseQuestion(lesson, exercise, random)),
    ...sentencesOf(lesson).map((sentence) => () => orderQuestion(course, lesson, sentence, random)),
  ];
  for (const make of shuffle(options, random)) {
    const question = make();
    if (question) return question;
  }
  throw new Error(`Lesson ${lesson.slug} has nothing to practice`);
}

/** A review question for a course word: its meaning, or (with a voice, now and then) hearing it. */
export function buildWordQuestion(course: Course, item: HangulItem, lesson: CourseLesson, listen: boolean, random: Random = Math.random): Question {
  const pool = unitWords(course, lesson);
  // Chinese has many words that mean or sound the same (商店 and 店, 他 and 她): only one may be offered.
  const avoid = course.language === 'zh' ? (other: HangulItem) => clashes(item, other) : undefined;
  if (course.language === 'zh' && random() < 1 / 3) return readQuestion(item, pool, random);
  if (listen && random() < 1 / 3) {
    const others = unique(
      shuffle(pool, random)
        .filter((w) => !avoid?.(w) && !(avoid && soundsAlike(item, w)))
        .map((w) => w.text),
    ).filter((t) => t !== item.text);
    return { kind: 'listen', item, answer: item.text, options: shuffle([item.text, ...others.slice(0, OPTIONS - 1)], random) };
  }
  return meaningQuestion(course, item, pool, random, avoid);
}

/** Typed questions at the end of a review: none in a very short one, two in a long one. */
const TYPED_IN_REVIEW = (questions: number) => (questions >= 8 ? 2 : questions >= 3 ? 1 : 0);

interface ReviewOptions {
  listen: boolean;
  random?: Random;
  /** Whether a card was learned. With it, HSK 1 words are asked in sentences about every other time, and a sentence or two is typed. */
  learned?: (id: string) => boolean;
}

/** One question per course card (a lesson or a word); ids the course doesn't know are skipped. */
export function buildCourseReview(course: Course, ids: string[], { listen, random = Math.random, learned }: ReviewOptions): Question[] {
  const taught = new Set(course.items.map((i) => i.id));
  // Names and numbers in a sentence have no card of their own.
  const known = (needs: string[]) => Boolean(learned) && needs.every((w) => !taught.has(course.wordId(w)) || learned!(course.wordId(w)));
  const questions = ids.flatMap((id) => {
    const lesson = course.lessons.find((l) => l.id === id);
    if (lesson) return [buildPatternQuestion(course, lesson, random)];
    const item = course.items.find((i) => i.id === id);
    if (!item) return [];
    const home = course.lessons.find((l) => l.words.some((w) => w.text === item.text))!;
    const uses = (home.uses ?? []).filter((u) => u.word === item.text && known(u.needs));
    if (uses.length && random() < 0.5) return [useQuestion(item, shuffle(uses, random)[0], random)];
    return [buildWordQuestion(course, item, home, listen, random)];
  });
  const shown = new Set(questions.map((q) => q.full?.text));
  const tasks = shuffle(course.lessons.flatMap((l) => (l.typing ?? []).filter((t) => known(t.needs)).map((task) => ({ l, task }))), random);
  // One that no question has shown, if there is any.
  const pick = (kind: TypingTask['kind']) => tasks.find((t) => t.task.kind === kind && !shown.has(t.task.full.text)) ?? tasks.find((t) => t.task.kind === kind);
  // A sentence to write before a question to answer freely.
  const typed = [pick('type'), pick('free')].flatMap((t) => (t ? [typingQuestion(t.l, t.task)] : []));
  return [...questions, ...typed.slice(0, TYPED_IN_REVIEW(questions.length))];
}
