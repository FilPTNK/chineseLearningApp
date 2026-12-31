import type { CourseLesson, CourseUnit, CourseWord } from './course';
import { ENDING_NAMES, type Ending } from './koreanGrammar';
import { conj, fill, lesson, line, s, translate } from './koreanLesson';
import { romanize } from './koreanRoman';

/**
 * Reads the Korean lessons kept as text files (src/data/korean/topik1.txt and topik2.txt). One entry per line:
 *
 *   ## slug | level | title | summary | word on the stage screen
 *   # slug | title | goal | pattern         a slug that ends in -review is a unit review
 *   * a paragraph of the explanation
 *   | when | example                        a row of the rule table
 *   - Korean | English                      an example sentence
 *   + word = meaning; word (roman) = …      new words; the romanization is worked out unless it is given
 *   @ name: Korean | English                a line of the dialogue
 *   ? text with ___ | English | right | wrong | …
 *   ~ verb ending | English                 pick the right form; endings are named in koreanGrammar.ts
 *   > English | right | wrong | …           pick the sentence that means it
 *
 * Lines that start with // are comments.
 */
export interface TextUnit extends CourseUnit {
  screen: string;
}

/** Meanings may have semicolons of their own, so a new word only starts where Hangul and a = follow. */
const NEXT_WORD = /;\s*(?=[가-힣][가-힣 ]*(?:\([a-z ]+\))? = )/;

function parseWord(entry: string): CourseWord {
  const match = /^([가-힣][가-힣 ]*?)\s*(?:\(([a-z ]+)\))? = (.+)$/.exec(entry.trim());
  if (!match) throw new Error(`Not a word: ${entry}`);
  const [, text, roman, en] = match;
  return { text, roman: roman ?? romanize(text), en };
}

export function parseKorean(source: string): TextUnit[] {
  const units: TextUnit[] = [];
  let now: CourseLesson | undefined;
  for (const raw of source.split(/\r?\n/)) {
    const row = raw.trim();
    if (!row || row.startsWith('//')) continue;
    const [mark] = row.split(' ', 1);
    const cells = row.slice(mark.length).split('|').map((cell) => cell.trim());
    const need = (count: number) => {
      if (cells.length < count || cells.some((cell) => !cell)) throw new Error(`Not enough on this line: ${row}`);
    };
    if (mark === '##') {
      need(5);
      const [slug, level, title, summary, screen] = cells;
      units.push({ slug, level, title, summary, screen, lessons: [] });
      continue;
    }
    if (mark === '#') {
      need(4);
      const [slug, title, goal, pattern] = cells;
      now = lesson(slug, { review: slug.endsWith('-review'), title, goal, pattern, explain: [], table: [], examples: [], words: [], dialogue: [], practice: [] });
      units[units.length - 1].lessons.push(now);
      continue;
    }
    if (!now) throw new Error(`Before the first lesson: ${row}`);
    switch (mark) {
      case '*':
        now.explain.push(row.slice(1).trim());
        break;
      case '|': {
        const [when, ...example] = cells;
        now.table.push([when, example.join(' | ')]);
        break;
      }
      case '-':
        need(2);
        now.examples.push(s(cells[0], cells[1]));
        break;
      case '+':
        now.words.push(...row.slice(1).split(NEXT_WORD).map(parseWord));
        break;
      case '@': {
        need(2);
        const at = cells[0].indexOf(': ');
        now.dialogue.push(line(cells[0].slice(0, at), cells[0].slice(at + 2), cells[1]));
        break;
      }
      case '?':
        need(4);
        now.practice.push(fill(cells[0], cells[1], cells.slice(2)));
        break;
      case '~': {
        need(2);
        const [verb, ending] = cells[0].split(' ');
        if (!(ending in ENDING_NAMES)) throw new Error(`No such ending: ${row}`);
        now.practice.push(conj(verb, ending as Ending, cells[1]));
        break;
      }
      case '>':
        need(3);
        now.practice.push(translate(cells[0], cells.slice(1)));
        break;
      default:
        throw new Error(`Unknown line: ${row}`);
    }
  }
  return units;
}
