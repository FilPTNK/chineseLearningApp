import { readFileSync } from 'node:fs';
import { romanize } from '../lib/koreanRoman';
import { parseKorean } from '../lib/koreanSource';
import { showsWord } from '../lib/koreanWords';

describe('Korean lessons as text', () => {
  it('reads a lesson', () => {
    const [unit] = parseKorean(`// a comment
## town | TOPIK 1 | In town | Get around | 길
# go-review | Going | Say where. | -(으)로
* Use 로.
| After a vowel | 버스로
- 버스로 가요. | I go by bus.
+ 길 = street; way; 맛없다 (ma deop da) = to taste bad
@ 린: 어디예요? | Where is it?
? 버스___ 가요. | I go by bus. | 로 | 를
~ 가다 if | if you go
> Go. | 가세요. | 와요.`);
    expect(unit).toMatchObject({ slug: 'town', level: 'TOPIK 1', screen: '길' });
    const [lesson] = unit.lessons;
    expect(lesson).toMatchObject({ id: 'ko:lesson:go-review', review: true, explain: ['Use 로.'], table: [['After a vowel', '버스로']] });
    expect(lesson.words).toEqual([{ text: '길', roman: 'gil', en: 'street; way' }, { text: '맛없다', roman: 'ma deop da', en: 'to taste bad' }]);
    expect(lesson.dialogue).toEqual([{ who: '린', text: '어디예요?', en: 'Where is it?' }]);
    expect(lesson.practice.map((e) => e.kind)).toEqual(['fill', 'conjugate', 'translate']);
  });

  it('stops at a line it cannot read', () => {
    const head = '## a | TOPIK 1 | A | B | 길\n# b | B | C | D\n';
    for (const line of ['~ 가다 nothing | x', '? 가___ | x | y', '+ word = x', 'oops']) expect(() => parseKorean(head + line), line).toThrow();
  });

  it.each([['박물관', 'bang mul gwan'], ['연락하다', 'yeol la ka da'], ['정류장', 'jeong nyu jang'], ['많다', 'man ta'], ['읽다', 'ik da'], ['같이', 'ga chi'], ['괜찮아요', 'gwaen cha na yo'], ['닫히다', 'da chi da']])(
    'romanizes %s',
    (ko, roman) => expect(romanize(ko)).toBe(roman),
  );

  it('romanizes nearly every beginner word as the dictionary does', () => {
    const words = [1, 2].flatMap((n) => JSON.parse(readFileSync(`public/vocab/topik${n}.json`, 'utf8')) as { hanzi: string; pinyin: string }[]);
    const same = words.filter((w) => romanize(w.hanzi) === w.pinyin).length;
    expect(same / words.length).toBeGreaterThan(0.97);
  });

  it('finds a phrase whose verb has changed', () => {
    expect(showsWord('이 옷이 마음에 들어요.', '마음에 들다')).toBe(true);
    expect(showsWord('마음이 아파요.', '마음에 들다')).toBe(false);
  });
});
