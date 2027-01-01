import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ImeFile } from '../../lib/pinyinIme';
import { CHINESE_COURSE } from './source';

/** Builds public/course/ime.json, the dictionary of the pinyin keyboard. Runs in Node only. */
const LEVELS = [1, 2, 3, 4, 5, 6, 0];
/** Second readings the word lists leave out. */
const ALSO: [string, string][] = [['谁', 'shui'], ['哪儿', "na'er"], ['这儿', "zhe'er"], ['那儿', "na'er"], ['那', 'nei'], ['这', 'zhei'], ['得', 'dei'], ['还', 'huan'], ['长', 'zhang'], ['了', 'liao']];

const read = (path: string) => JSON.parse(readFileSync(join(process.cwd(), path), 'utf8'));
const toneless = (pinyin: string) =>
  pinyin.toLowerCase().normalize('NFD').replace(/u\u0308/g, 'v').replace(/u([\u0300\u0301\u0304\u030c])\u0308/g, 'v').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z\s]/g, ' ').trim().replace(/\s+/g, "'");

export function imeFile(): ImeFile {
  const list: [text: string, pinyin: string][] = [
    ...LEVELS.flatMap((l) => (read(`public/vocab/hsk${l}.json`) as { hanzi: string; pinyin: string }[]).map((w): [string, string] => [w.hanzi, toneless(w.pinyin)])),
    ...Object.entries(read('src/data/chinese/names.json') as Record<string, string>).map(([text, pinyin]): [string, string] => [text, toneless(pinyin)]),
    ...[...'零一二三四五六七八九十'].map((c, i): [string, string] => [c, 'ling yi er san si wu liu qi ba jiu shi'.split(' ')[i]]),
    ...ALSO,
  ];
  const seen = new Map<string, number>();
  const pairs: Record<string, number> = {};
  const sentences = CHINESE_COURSE.lessons.flatMap((l) => [...l.examples, ...l.dialogue, ...(l.uses ?? []).map((u) => u.full), ...(l.typing ?? []).map((t) => t.full)]);
  // Numbers are typed digit by digit: 二十五 is 二 十 五.
  const digits = (word: string) => (/^[零一二两三四五六七八九十百千]+$/.test(word) ? [...word] : [word]);
  for (const words of sentences.map((s) => (s.words ?? []).flatMap(digits)))
    words.forEach((word, i) => {
      seen.set(word, (seen.get(word) ?? 0) + 1);
      if (i) pairs[`${words[i - 1]} ${word}`] = (pairs[`${words[i - 1]} ${word}`] ?? 0) + 1;
    });

  for (const d of '一二三四五六七八九') for (const pair of [`${d} 十`, `十 ${d}`, ...[...'号月点岁分'].flatMap((unit) => [`${d} ${unit}`, `十 ${unit}`])]) pairs[pair] = Math.max(pairs[pair] ?? 0, 20);

  const words = new Map<string, ImeFile['words'][number]>();
  const add = (text: string, pinyin: string, cost: number) => {
    const id = `${text} ${pinyin}`;
    if (pinyin && /^[\u4e00-\u9fff]+$/.test(text) && !(words.has(id) && words.get(id)![2] <= cost)) words.set(id, [text, pinyin, Math.round(cost * 10) / 10]);
  };
  list.forEach(([text, pinyin], rank) => {
    const cost = 6 + Math.log(20 + rank) - 0.8 * Math.log(1 + (seen.get(text) ?? 0));
    add(text, pinyin, cost);
    // Every character can be typed alone, too.
    const syllables = pinyin.split("'");
    if (syllables.length > 1 && syllables.length === [...text].length) [...text].forEach((c, i) => add(c, syllables[i], 8.5 + Math.log(20 + rank)));
  });
  return { words: [...words.values()], pairs };
}
