import { searchDictionary } from '../lib/dictionary';
import { RADICAL_LIST, radicalScenes } from '../lib/radicalScenes';
import lessons from '../data/lessons.json';
import { lessonRadicals, wordRadicals } from '../lib/radicals';
import { radicalDirectory, searchRadicals } from '../lib/radical-directory';

describe('dictionary radicals', () => {
  it('preserves reading order, simplified forms and glosses for common variants', () => {
    const result = wordRadicals('汉语');
    expect(result.map(({ character, radical }) => [character, radical])).toEqual([['汉', '水'], ['语', '讠']]);
    expect(result[0].gloss).toContain('氵');
    expect(result[1].gloss).toContain('lời nói');
  });

  it('distinguishes visually similar radicals', () => {
    expect(wordRadicals('脑').at(0)?.radical).toBe('肉');
    expect(wordRadicals('月').at(0)?.radical).toBe('月');
    expect(wordRadicals('都').at(0)?.radical).toBe('邑');
    expect(wordRadicals('院').at(0)?.radical).toBe('阜');
  });

  it('shows repeated characters once and skips unknown symbols', () => {
    expect(wordRadicals('爸爸!').map((entry) => entry.character)).toEqual(['爸']);
    expect(wordRadicals('')).toEqual([]);
  });

  it('provides a Vietnamese gloss for every character used in HSK lessons', () => {
    const characters = new Set(lessons.flatMap((lesson) => lesson.wordIds.flatMap((word) => [...word])));
    const missing = [...characters].filter((character) => !wordRadicals(character)[0]?.gloss);
    expect(missing).toEqual([]);
  });

  it('omits simple and standalone glyphs from lessons without removing dictionary entries', () => {
    expect(lessonRadicals('三木水月青鱼')).toEqual([]);
    expect(lessonRadicals('三棵树').map(note => note.character)).toEqual(['棵', '树']);
    expect(wordRadicals('三')).toHaveLength(1);
  });

  it('covers every Kangxi radical with two distinct glossed vocabulary examples', () => {
    expect(radicalDirectory).toHaveLength(214);
    for (const entry of radicalDirectory) {
      expect(entry.words.length).toBeGreaterThanOrEqual(2);
      expect(new Set(entry.words.map(([word]) => word)).size).toBe(entry.words.length);
      expect(entry.radical.meaning).toMatch(/\S/);
      expect(entry.radical.pinyin).toMatch(/^\p{L}+$/u);
      for (const fields of entry.words) {
        expect(fields).toHaveLength(3);
        expect(fields.every(field => field.trim().length)).toBe(true);
      }
    }
  });

  it('finds a radical by shape, reading, Vietnamese name or meaning, and by a word that has it', () => {
    const first = (query: string) => searchRadicals(query)[0]?.radical.glyph;
    expect(first('mù')).toBe('木');
    expect(first('mộc')).toBe('木');
    expect(first('cay')).toBe('木');
    expect(first('氵')).toBe('水');
    expect(searchRadicals('花朵').map((r) => r.radical.glyph)).toEqual(['艹']);
    expect(searchRadicals('森林').map((r) => r.radical.glyph)).toEqual(['木']);
    expect(searchRadicals('cây').map((r) => r.radical.glyph)).not.toContain('辛');
    expect(searchRadicals('cay').map((r) => r.radical.glyph)).toContain('辛');
    expect(searchRadicals('zzz')).toEqual([]);
  });

  it('shows the 59 pictures of the lessons first, and writes the others', () => {
    const drawn = radicalDirectory.filter((r) => !r.radical.plain);
    expect(drawn.map((r) => r.radical.id).sort()).toEqual(RADICAL_LIST.map((r) => r.id).sort());
    expect(radicalDirectory.slice(0, drawn.length)).toEqual(drawn);
    expect(radicalScenes(drawn[0].radical)[0]).toBe('picture');
    const plain = radicalDirectory.find((r) => r.radical.glyph === '马')!;
    expect(radicalScenes(plain.radical)).not.toContain('picture');
  });
});

describe('dictionary search', () => {
  const words = [
    { id: '树', hanzi: '树', pinyin: 'shù', english: 'tree', vi: 'cây' },
    { id: '茶', hanzi: '茶', pinyin: 'chá', english: 'tea', vi: 'trà' },
    { id: '走', hanzi: '走', pinyin: 'zǒu', english: 'to walk', vi: 'đi bộ' },
    { id: '辣', hanzi: '辣', pinyin: 'là', english: 'spicy', vi: 'cay' },
  ].map((w) => ({ ...w, hsk: 1 }));
  const find = (query: string) => searchDictionary(words, query).map((w) => w.id);

  it('matches characters, pinyin, English and Vietnamese', () => {
    expect(find('茶')).toEqual(['茶']);
    expect(find('cha')).toEqual(['茶']);
    expect(find('walk')).toEqual(['走']);
    expect(find('di bo')).toEqual(['走']);
  });

  it('respects Vietnamese accents when they are typed', () => {
    expect(find('cây')).toEqual(['树']);
    expect(find('cay')).toEqual(['树', '辣']);
  });
});
