// Lists what the recorded voice reads: node scripts/voice/list.mjs > scripts/voice/list.json
// Every word of HSK 1, its characters, their sound parts and radicals, and the syllables of the sound practice.
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { ALL_SOUNDS } = await vite.ssrLoadModule('/src/lib/sounds.ts');
const { RADICAL_LIST, saidAs } = await vite.ssrLoadModule('/src/lib/radicalScenes.ts');
await vite.close();

const texts = new Map();
const add = (text, pinyin) => text && pinyin && !texts.has(text) && texts.set(text, pinyin);
const outline = JSON.parse(readFileSync('src/data/chinese-outline.json', 'utf8'));
const units = outline.map((u, i) => [u, `public/course/u${i + 1}.json`]).filter(([u]) => u.level === 'HSK 1').map(([, file]) => JSON.parse(readFileSync(file, 'utf8')));
for (const { unit } of units) for (const lesson of unit.lessons) for (const word of lesson.words) add(word.text, word.roman);
for (const radical of RADICAL_LIST) add(saidAs(radical), radical.pinyin);
for (const { characters } of units) for (const [char, note] of Object.entries(characters)) add(char, note.pinyin);
for (const { characters } of units) for (const note of Object.values(characters)) for (const part of note.parts ?? []) if (part.role === 'sound') add(part.glyph, part.read);

// How often each character is read in each way, to learn how the voice spells a syllable.
const readings = {};
for (const file of readdirSync('public/vocab').filter((f) => f.startsWith('hsk')))
  for (const { hanzi, pinyin } of JSON.parse(readFileSync(`public/vocab/${file}`, 'utf8'))) {
    const syllables = pinyin.toLowerCase().split(' ');
    if (syllables.length === [...hanzi].length) [...hanzi].forEach((c, i) => ((readings[c] ??= {})[syllables[i]] = (readings[c][syllables[i]] ?? 0) + 1));
  }
console.log(JSON.stringify({ texts: [...texts], readings, sounds: ALL_SOUNDS }));
