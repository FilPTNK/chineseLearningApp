import { t } from './i18n';
import { ALL_HANGUL_ITEMS, type HangulItem, type HangulUnit } from './hangul';
import { buildQuestion, buildSpellQuestion, canListen, spellWordOf, type Question } from './hangulQuiz';
import { CREDIT_GRACE_MS, lessonParts, type LessonPart } from './lessonParts';
import { spaced } from './partQuiz';
import { shuffle, type Random } from './random';
import { isDue, type Card } from './srs';
import { wholeWord } from './writing';

/** Letters of other units that are due come back too, a couple in each part. */
const DUE_ITEMS = 2;
const SPELLED = 2;

interface Options {
  cards: Record<string, Card>;
  listen: boolean;
  now?: number;
  random?: Random;
}

/**
 * Questions for one part of a Hangul unit: each new letter is read, then found from its romanization (longer words by ear, with a voice), then written. The
 * letters of the part before come back once, and the last part asks the whole unit.
 */
export function buildHangulQuiz(unit: HangulUnit, part: LessonPart, { cards, listen, now = Date.now(), random = Math.random }: Options): Question[] {
  const mix = <T,>(list: readonly T[]) => shuffle(list, random);
  const parts = lessonParts(unit.items.length);
  const taught = unit.items.slice(0, part.to);
  const fresh = unit.items.slice(part.from, part.to);
  const isLast = part.number === parts.length;
  const met = isLast ? unit.items.slice(0, part.from) : unit.items.slice(parts[part.number - 2]?.from ?? 0, part.from);
  const inUnit = new Set(unit.items.map((i) => i.id));
  const due = ALL_HANGUL_ITEMS.filter((i) => !inUnit.has(i.id) && cards[i.id] && isDue(cards[i.id], now + CREDIT_GRACE_MS)).slice(0, DUE_ITEMS);
  /** Letters the learner knows make the best wrong answers. */
  const known = [...taught, ...ALL_HANGUL_ITEMS.filter((i) => !inUnit.has(i.id) && cards[i.id])];

  const read = (item: HangulItem) => buildQuestion(item, 'read', random, known);
  const find = (item: HangulItem): Question => {
    if (listen && canListen(item)) return buildQuestion(item, 'listen', random, known);
    const { options } = buildQuestion(item, 'listen', random, known);
    return { kind: 'choice', item, prompt: t('Which one is read {0}?', item.roman), options, answer: item.text, full: { text: item.text, roman: item.roman, en: item.meaning ?? '' } };
  };
  const write = (item: HangulItem): Question => ({ kind: 'write', item, options: [], answer: item.text, cells: wholeWord(item.text), fallback: find(item) });
  const again = [read, find, write];

  const back = mix(met).map((item, i) => again[i % again.length](item));
  const old = due.map((item, i) => (i ? find(item) : read(item)));
  const spelled = mix(taught)
    .filter((item) => spellWordOf(item))
    .slice(0, SPELLED)
    .flatMap((item) => buildSpellQuestion(item, random) ?? []);
  const half = Math.ceil(back.length / 2);
  return spaced([...mix(fresh).map(read), ...mix([...fresh.map(find), ...back.slice(0, half), ...old]), ...mix([...fresh.map(write), ...back.slice(half), ...spelled])], 1);
}
