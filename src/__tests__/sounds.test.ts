import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import CLIPS from '../data/chinese-voice.json';
import { CHINESE_COURSE } from '../data/chinese/source';
import type { Question } from '../lib/hangulQuiz';
import { withRecordings } from '../lib/recordings';
import { ALL_SOUNDS, buildSoundRound, LESSON_SOUNDS, ROUND, SOUND_SETS, soundQuestion, SPOKEN, toPinyin } from '../lib/sounds';

describe('sounds to tell apart', () => {
  it('are written as pinyin', () => {
    expect(['hao3', 'xie4', 'dui4', 'liu4', 'jiu3', 'guo1', 'dou1', 'lv4', 'yi1', 'shuo1', 'xiong2'].map(toPinyin)).toEqual(['hǎo', 'xiè', 'duì', 'liù', 'jiǔ', 'guō', 'dōu', 'lǜ', 'yī', 'shuō', 'xióng']);
  });

  it('each have a recording, as the words of HSK 1 do, and none is left over or used for two sounds', () => {
    const files = readdirSync('public/sounds').filter((f) => f.endsWith('.m4a'));
    expect(files.sort()).toEqual([...new Set([...ALL_SOUNDS, ...Object.values(CLIPS)])].map((s) => `${s}.m4a`).sort());
    const words = CHINESE_COURSE.units.filter((u) => u.level === 'HSK 1').flatMap((u) => u.lessons.flatMap((l) => l.words));
    expect(words.filter((w) => !(w.text in CLIPS))).toEqual([]);
    // Named after how the word is read, so a file can't be given to the wrong word.
    const plain = (name: string) => name.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC').replace(/ü/g, 'v').replace(/[\d\s]/g, '').toLowerCase();
    const named = CLIPS as Record<string, string>;
    expect(words.filter((w) => plain(named[w.text]) !== plain(w.roman)).map((w) => [w.text, w.roman, named[w.text]])).toEqual([]);
    expect(new Set(files.map((f) => readFileSync(`public/sounds/${f}`).toString('base64'))).size).toBe(files.length);
    expect(existsSync('public/sounds/SOURCE.txt')).toBe(true);
  });

  it('each have a character for the device voice, read that way in the word lists', () => {
    expect(Object.keys(SPOKEN).sort()).toEqual(ALL_SOUNDS);
    // Each character's readings in all HSK words; the few that have more are read as here when they stand alone.
    const readings = new Map<string, Set<string>>();
    for (const file of readdirSync('public/vocab').filter((f) => f.startsWith('hsk')))
      for (const { hanzi, pinyin } of JSON.parse(readFileSync(`public/vocab/${file}`, 'utf8')) as { hanzi: string; pinyin: string }[]) {
        const syllables = pinyin.toLowerCase().split(' ');
        if (syllables.length === [...hanzi].length) [...hanzi].forEach((c, i) => readings.set(c, (readings.get(c) ?? new Set()).add(syllables[i])));
      }
    const wrong = Object.entries(SPOKEN).filter(([s, c]) => readings.has(c) && !readings.get(c)!.has(toPinyin(s)));
    expect(wrong).toEqual([]);
    const marked = (c: string) => [...(readings.get(c) ?? [])].filter((r) => r !== r.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC'));
    expect(Object.values(SPOKEN).filter((c) => marked(c).length > 1).sort()).toEqual(['乐', '大', '好', '少', '当', '看']);
  });

  it('come in groups of two to four different ones', () => {
    for (const group of [...SOUND_SETS, ...Object.values(LESSON_SOUNDS).flat()].flatMap((s) => s.groups)) expect([group, group.length >= 2 && group.length <= 4 && new Set(group).size === group.length]).toEqual([group, true]);
  });

  it('belong to words of their own lesson', () => {
    const lessons = CHINESE_COURSE.units[0].lessons;
    expect(Object.keys(LESSON_SOUNDS)).toEqual(lessons.map((l) => l.slug));
    for (const lesson of lessons) for (const { word } of LESSON_SOUNDS[lesson.slug]) expect(lesson.words.map((w) => w.text)).toContain(word);
  });

  it('play any one of the group, so the answer can’t be guessed', () => {
    const played = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const q = soundQuestion(['hao1', 'hao2', 'hao3', 'hao4']);
      expect(q.options).toEqual(['hāo', 'háo', 'hǎo', 'hào']);
      played.add(q.sounds![q.options.indexOf(q.answer)]);
    }
    expect(played.size).toBe(4);
  });

  it('make a round of ten without the same group twice in a row', () => {
    for (const set of SOUND_SETS) {
      const ids = buildSoundRound(set).map((q) => q.item.id);
      expect(ids).toHaveLength(ROUND);
      expect(ids.filter((id, i) => id === ids[i - 1])).toEqual([]);
    }
  });

  it('are left out when their recording can’t be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    const other = { kind: 'read' } as Question;
    expect(await withRecordings([soundQuestion(['ma1', 'ma2']), other])).toEqual([other]);
    vi.unstubAllGlobals();
  });
});
