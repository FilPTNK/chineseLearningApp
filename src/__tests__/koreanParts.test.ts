import outline from '../data/korean-outline.json';
import { HANGUL_UNITS } from '../lib/hangul';
import { buildHangulQuiz } from '../lib/hangulPartQuiz';
import { hangulData, hangulParts } from '../lib/hangulStrokes';
import { KOREAN_COURSE, outlineFile, TOPIK_COURSE_LEVELS } from '../lib/koreanCourse';
import { searchKorean, searchLetters } from '../lib/koreanDictionary';
import { KOREAN_OUTLINE } from '../lib/koreanOutline';
import { showsWord } from '../lib/koreanWords';
import { applyPart, doneParts, lessonParts, lessonUpNext } from '../lib/lessonParts';
import { buildPartQuiz } from '../lib/partQuiz';
import { createInitialState } from '../lib/storage';
import { defaultPlan, forecast, logId, logLine, readLog, readPlan } from '../lib/studyPlan';

function seededRandom(seed: number) {
  let x = seed * 7919;
  return () => (x = (x * 16807) % 2147483647) / 2147483647;
}

const NOW = new Date(2026, 11, 30, 9);
const empty = { srs: {}, lessons: {} };

describe('Hangul strokes', () => {
  it('writes every letter, block and word taught, inside the box', () => {
    const texts = [...HANGUL_UNITS.flatMap((u) => u.items.map((i) => i.text)), ...KOREAN_COURSE.lessons.flatMap((l) => l.words.map((w) => w.text))];
    for (const char of new Set([...texts.join('')].filter((c) => c !== ' '))) {
      const { strokes, medians } = hangulData(char);
      expect(strokes.length, char).toBeGreaterThan(0);
      expect(medians.length, char).toBe(strokes.length);
      for (const [x, y] of medians.flat()) {
        expect(x, char).toBeGreaterThanOrEqual(0);
        expect(x, char).toBeLessThanOrEqual(1024);
        expect(y, char).toBeGreaterThanOrEqual(-124);
        expect(y, char).toBeLessThanOrEqual(900);
      }
    }
  });

  it('names the letters of a syllable in writing order', () => {
    expect(hangulParts('한').map((p) => [p.letter, p.role])).toEqual([['ㅎ', 'initial'], ['ㅏ', 'vowel'], ['ㄴ', 'final']]);
  });
});

describe('Korean words in sentences', () => {
  it('finds a word with its particles and endings, and not inside another word', () => {
    expect(showsWord('저는 학생이에요.', '학생')).toBe(true);
    expect(showsWord('저는 대학생이에요.', '학생')).toBe(false);
    expect(showsWord('같이 영화를 봤어요.', '보다')).toBe(true);
    expect(showsWord('이거 뭐예요?', '이')).toBe(false);
  });
});

describe('Korean lessons in parts', () => {
  it.each(TOPIK_COURSE_LEVELS)('teaches at most three new words in a part and asks 10 to 18 questions: %s', { timeout: 20_000 }, (level) => {
    for (const lesson of KOREAN_COURSE.units.filter((u) => u.level === level).flatMap((u) => u.lessons)) {
      const parts = lessonParts(lesson.words.length);
      for (const part of parts) {
        expect(part.to - part.from, lesson.slug).toBeLessThanOrEqual(3);
        for (const listen of [true, false]) {
          const quiz = buildPartQuiz(KOREAN_COURSE, lesson, part, { cards: {}, listen, now: NOW.getTime(), random: seededRandom(1) });
          expect(quiz.length, `${lesson.slug} ${part.number}`).toBeGreaterThanOrEqual(10);
          expect(quiz.length, `${lesson.slug} ${part.number}`).toBeLessThanOrEqual(18);
          for (const q of quiz.filter((q) => q.kind !== 'match')) {
            // Tiles may repeat: 일요일 needs 일 twice.
            if (!['spell', 'order'].includes(q.kind)) expect(new Set(q.options).size, `${lesson.slug} ${q.prompt ?? q.item.text}`).toBe(q.options.length);
            if (!listen) expect(['listen', 'dictate'].includes(q.kind) || (q.kind === 'hear' && !q.written)).toBe(false);
          }
        }
      }
    }
  });

  it('asks each new letter to be read, found and written', () => {
    for (const unit of HANGUL_UNITS)
      for (const part of lessonParts(unit.items.length)) {
        const quiz = buildHangulQuiz(unit, part, { cards: {}, listen: false, now: NOW.getTime(), random: seededRandom(2) });
        for (const item of unit.items.slice(part.from, part.to))
          expect(quiz.filter((q) => q.item.id === item.id).map((q) => q.kind), `${unit.slug} ${item.text}`).toEqual(expect.arrayContaining(['read', 'choice', 'write']));
      }
  });

  it('counts the parts of a Hangul unit from its cards, without a card for the unit', () => {
    const [unit] = HANGUL_UNITS;
    const ids = unit.items.map((i) => i.id);
    const parts = lessonParts(ids.length);
    const newWordIds = ids.slice(0, parts[0].to);
    const state = applyPart(createInitialState(), { lessonId: unit.id, part: 1, partCount: parts.length, newWordIds, results: newWordIds.map((id) => ({ id, passed: true })), sentences: { right: 0, total: 0 }, cardsOnly: true }, NOW.getTime());
    expect(Object.keys(state.srs)).toEqual(newWordIds);
    expect([...doneParts(state, unit.id, parts.length, ids)]).toEqual([1]);
    expect(lessonUpNext(KOREAN_OUTLINE.units, state)?.id).toBe(unit.id);
  });
});

describe('Korean outline', () => {
  it('matches the lessons (run `npm run course` after editing them)', () => {
    expect(outline).toEqual(JSON.parse(JSON.stringify(outlineFile())));
  });
});

describe('Korean study plan', () => {
  it('goes through Hangul, then TOPIK 1 and 2, apart from the Chinese plan', () => {
    const plan = { ...defaultPlan(KOREAN_OUTLINE, empty, NOW), goal: 'TOPIK 2', date: '2027-12-31' };
    expect(readPlan(plan, KOREAN_OUTLINE)).toEqual(plan);
    // Plans saved while TOPIK 1 was called Part 1 keep their goal.
    expect(readPlan({ ...plan, goal: 'Part 1' }, KOREAN_OUTLINE)?.goal).toBe('TOPIK 1');
    const view = forecast(KOREAN_OUTLINE, empty, plan, NOW);
    expect(view.words.total).toBe(KOREAN_OUTLINE.units.filter((u) => ['Hangul', 'TOPIK 1', 'TOPIK 2'].includes(u.level)).flatMap((u) => u.lessons).reduce((n, l) => n + l.words, 0));
    expect(view.finish).toBeTruthy();
    expect(view.days[0].tasks[0]).toMatchObject({ kind: 'lesson', lesson: { slug: HANGUL_UNITS[0].slug } });

    const line = logLine({ at: NOW.getTime(), kind: 'review', words: 5, score: 80 });
    const lessons = { [logId('ko')]: { completedWordIds: [line] } };
    expect(readLog(lessons, 'ko')).toHaveLength(1);
    expect(readLog(lessons, 'zh')).toHaveLength(0);
  });
});

describe('Korean dictionary', () => {
  const words = [
    { id: 'ko:나무', hanzi: '나무', pinyin: 'na mu', english: 'tree', hsk: 1 },
    { id: 'ko:소나무', hanzi: '소나무', pinyin: 'so na mu', english: 'pine tree', hsk: 3 },
  ];
  it('finds words by Hangul, sound or meaning, and letters by sound', () => {
    for (const query of ['나무', 'namu', 'na mu', 'tree']) expect(searchKorean(words, query).map((w) => w.hanzi), query).toEqual(['나무', '소나무']);
    expect(searchLetters('ㅋ').map((l) => l.text)).toEqual(['ㅋ']);
    expect(searchLetters('eo').map((l) => l.text)).toEqual(['ㅓ']);
  });
});
