import { readFileSync } from 'node:fs';
import { loadUnits } from '../lib/chineseCourse';
import { clashes } from '../lib/clashes';
import { setTeachIn } from '../lib/teachIn';
import { loadWords } from '../lib/vocab';

beforeEach(() => {
  vi.stubGlobal('fetch', async (url: string) => new Response(readFileSync(`public/${url.replace(/^\//, '')}`, 'utf8')));
});
afterEach(() => {
  vi.unstubAllGlobals();
  setTeachIn('en');
});

it('gives the words of a lesson their meaning in the chosen language', async () => {
  const hello = async () => (await loadUnits([1])).items.find((i) => i.text === '你好')!;
  const english = await hello();
  setTeachIn('vi');
  const vietnamese = await hello();
  expect(vietnamese.meaning).toBe('xin chào');
  expect(vietnamese.also).toBe(english.meaning);
  setTeachIn('en');
  expect(await hello()).toEqual(english);
});

it('has Vietnamese for every word of the course', async () => {
  setTeachIn('vi');
  const course = await loadUnits(Array.from({ length: 39 }, (_, i) => i + 1));
  expect(course.items.length).toBeGreaterThan(3000);
  expect(course.items.filter((i) => !i.also).map((i) => i.text)).toEqual([]);
});

it('uses Vietnamese in writing and flashcards, and English where there is none', async () => {
  const english = await loadWords(['你好']);
  setTeachIn('vi');
  expect((await loadWords(['你好']))['你好'].english).toBe('xin chào');
  setTeachIn('en');
  expect(await loadWords(['你好'])).toEqual(english);
});

it('never offers two words that are the same in either language', () => {
  const word = (text: string, meaning: string, also: string) => ({ text, roman: text, meaning, also });
  expect(clashes(word('商店', 'cửa hàng', 'store'), word('店', 'tiệm', 'shop; store'))).toBe(true);
  expect(clashes(word('商店', 'cửa hàng', 'store'), word('书', 'sách', 'book'))).toBe(false);
});
