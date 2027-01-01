/**
 * A pinyin keyboard, like the ones on Chinese phones and computers: letters without tones go in, a whole sentence of
 * characters comes out, and the candidates offer other words for it or for its beginning. The words and how often
 * they follow each other are in public/course/ime.json, written by scripts/build-course.mjs from the HSK lists and
 * the sentences of the course.
 */
export interface ImeFile {
  /** [characters, toneless pinyin with ' between syllables (ü is v), cost]: the more common, the cheaper. */
  words: [text: string, pinyin: string, cost: number][];
  /** "我 想": how often the second word follows the first in the course. */
  pairs: Record<string, number>;
}

export interface Candidate {
  text: string;
  /** How many of the letters it uses; the rest stays to be converted. */
  length: number;
}

interface Entry {
  text: string;
  key: string;
  initials: string;
  /** Where its syllables end, to respect an apostrophe the learner typed (xi'an). */
  breaks: Set<number>;
  cost: number;
}

/** Sentences kept at every letter while looking for the best one. */
const BEAM = 12;
const MAX_CANDIDATES = 60;
/** What guessing the end of a word costs, so finished words win. */
const UNFINISHED = 6;

const plainLetters = (typed: string) => typed.toLowerCase().replace(/ü/g, 'v').replace(/[^a-z]/g, '');

/** Where the apostrophes stand, counted in letters. */
function marksIn(typed: string): number[] {
  const marks: number[] = [];
  let letters = 0;
  for (const c of typed) if (c === "'" || c === '’') marks.push(letters);
  else letters++;
  return marks;
}

export function createIme({ words, pairs }: ImeFile) {
  const byKey = new Map<string, Entry[]>();
  const entries = words.map(([text, pinyin, cost]): Entry => {
    const syllables = pinyin.split("'");
    const breaks = new Set<number>();
    syllables.reduce((at, s) => (breaks.add(at + s.length), at + s.length), 0);
    return { text, key: syllables.join(''), initials: syllables.map((s) => s[0]).join(''), breaks, cost };
  });
  entries.sort((a, b) => a.cost - b.cost);
  for (const entry of entries) byKey.set(entry.key, [...(byKey.get(entry.key) ?? []), entry]);
  const longest = Math.max(0, ...entries.map((e) => e.key.length));
  const pairBonus = (before: string, word: string) => {
    const n = pairs[`${before} ${word}`];
    return n ? 2 + Math.log(n) : 0;
  };

  /** The most likely sentence for all of the letters, or null when they are not pinyin. The last word may be unfinished. */
  function sentence(letters: string, marks: number[]): string | null {
    interface Path { text: string; last: string; cost: number }
    const at: Path[][] = Array.from({ length: letters.length + 1 }, () => []);
    at[0] = [{ text: '', last: '', cost: 0 }];
    const keep = (place: number, path: Path) => {
      const list = at[place];
      // Only the cheapest way to end on a word matters for what comes after it.
      const same = list.findIndex((p) => p.last === path.last);
      if (same >= 0 && list[same].cost <= path.cost) return;
      if (same >= 0) list.splice(same, 1);
      list.push(path);
      list.sort((a, b) => a.cost - b.cost);
      if (list.length > BEAM) list.pop();
    };
    for (let i = 0; i < letters.length; i++) {
      if (!at[i].length) continue;
      const inside = (entry: Entry, length: number) => marks.every((m) => m <= i || m >= i + length || entry.breaks.has(m - i));
      const extend = (entry: Entry, length: number, extra: number) => {
        if (!inside(entry, length)) return;
        for (const path of at[i]) keep(i + length, { text: path.text + entry.text, last: entry.text, cost: path.cost + entry.cost + extra - (extra ? 0 : pairBonus(path.last, entry.text)) });
      };
      for (let length = 1; length <= Math.min(longest, letters.length - i); length++)
        for (const entry of (byKey.get(letters.slice(i, i + length)) ?? []).slice(0, 30)) extend(entry, length, 0);
      const rest = letters.slice(i);
      if (rest.length <= longest) {
        let found = 0;
        for (const entry of entries) {
          if (found === 4) break;
          if (entry.key.length > rest.length && entry.key.startsWith(rest)) {
            found++;
            extend(entry, rest.length, UNFINISHED);
          }
        }
      }
    }
    return at[letters.length][0]?.text ?? null;
  }

  /** What to offer for the letters typed: the whole sentence first, then words, then shorter beginnings. */
  function candidates(typed: string): Candidate[] {
    const letters = plainLetters(typed);
    if (!letters) return [];
    const marks = marksIn(typed);
    const out: Candidate[] = [];
    const add = (text: string, length: number) => {
      if (!out.some((c) => c.text === text)) out.push({ text, length });
    };
    const allowed = (entry: Entry, length: number) => marks.every((m) => m <= 0 || m >= length || entry.breaks.has(m));
    const best = sentence(letters, marks);
    if (best) add(best, letters.length);
    for (const entry of byKey.get(letters) ?? []) if (allowed(entry, letters.length)) add(entry.text, letters.length);
    // nh for 你好, as people really type.
    if (letters.length > 1) for (const entry of entries.filter((e) => e.initials === letters).slice(0, 5)) add(entry.text, letters.length);
    for (const entry of entries.filter((e) => e.key.length > letters.length && e.key.startsWith(letters) && allowed(e, letters.length)).slice(0, 5)) add(entry.text, letters.length);
    for (let length = Math.min(longest, letters.length - 1); length > 0; length--)
      for (const entry of byKey.get(letters.slice(0, length)) ?? []) if (allowed(entry, length)) add(entry.text, length);
    return out.slice(0, MAX_CANDIDATES);
  }

  return { candidates };
}

export type Ime = ReturnType<typeof createIme>;

/** The letters left after a candidate took the first `length` of them. */
export function leftOver(typed: string, length: number): string {
  let used = 0;
  let i = 0;
  while (i < typed.length && used < length) if (/[a-zü]/i.test(typed[i++])) used++;
  return typed.slice(i).replace(/^['’]+/, '');
}

let loading: Promise<Ime> | null = null;
export function loadIme(): Promise<Ime> {
  loading ??= fetch(`${import.meta.env.BASE_URL}course/ime.json`).then(async (response) => {
    if (!response.ok) throw new Error('Could not load the pinyin keyboard');
    return createIme((await response.json()) as ImeFile);
  });
  // A failed download is tried again next time.
  loading.catch(() => (loading = null));
  return loading;
}
