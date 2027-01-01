import { DECK_SETS } from '../lib/deckSets';
import { CHINESE_VOCAB } from '../lib/vocab';
import { addSet, setPaid, addRound, badgesOf, BOOST_MS, buy, buyProblem, collectBadge, collectQuest, addLeagueResult, GAME, gameStreak, questsOf, readGame, toCollect, xpFor, boostEnds, type Round } from '../lib/rewards';
import { newCard } from '../lib/srs';
import { createInitialState, type AppState } from '../lib/storage';
import { mergeStates } from '../sync/merge';

const NOW = new Date(2026, 2, 11, 15);
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
const round = (patch: Partial<Round> = {}): Round => ({ at: NOW.getTime(), kind: 'lesson', language: 'zh', items: 10, correct: 10, xp: 15, ...patch });
const withRounds = (n: number, patch: Partial<Round> = {}) =>
  Array.from({ length: n }).reduce<AppState>((s, _, i) => addRound(s, round({ at: NOW.getTime() + i, ...patch })), createInitialState());
const rich = (coins: number): AppState => ({ ...createInitialState(), lessons: { [GAME]: { completedWordIds: [`q|1|2026-01-01|gift|${coins}`] } } });
const game = (s: AppState) => readGame(s.lessons);

describe('XP', () => {
  it('pays 5 to 20 a round, a bonus for a perfect one, and double with a boost', () => {
    expect(xpFor(0, null)).toBe(0);
    expect(xpFor(10, 0)).toBe(5);
    expect(xpFor(12, 9)).toBe(9);
    expect(xpFor(18, 18)).toBe(23);
    expect(xpFor(40, 39)).toBe(20);
    expect(xpFor(2, 2)).toBe(5);
    expect(xpFor(12, 9, true)).toBe(18);
    expect(xpFor(9, null)).toBe(9);
  });

  it('reads rounds back from the log', () => {
    const s = addRound(withRounds(1), round({ at: 5, kind: 'sounds', language: 'ko', correct: null, xp: 8 }));
    expect(game(s).rounds[0]).toEqual({ at: 5, kind: 'sounds', language: 'ko', items: 10, correct: null, xp: 8 });
    expect(game(s).xp).toBe(23);
  });
});

describe('daily quests', () => {
  it('are the same three all day, and pay once', () => {
    let s = withRounds(8);
    const { quests } = questsOf(game(s), NOW);
    expect(quests).toHaveLength(3);
    expect(quests.every((q) => q.state === 'ready')).toBe(true);
    expect(collectQuest(s, 'all', NOW)).toBe(s);
    for (const q of quests) s = collectQuest(collectQuest(s, q.id, NOW), q.id, NOW);
    expect(game(s).coins).toBe(45);
    s = collectQuest(collectQuest(s, 'all', NOW), 'all', NOW);
    expect(game(s).coins).toBe(60);
    expect(questsOf(game(s), NOW).chest).toBe('collected');
  });

  it('can always be finished on every day of a year', () => {
    for (let d = 0; d < 365; d++) {
      const day = new Date(2026, 0, 1 + d, 12);
      const s = withRounds(8, { at: day.getTime() });
      const full = Array.from({ length: 8 }).reduce<AppState>((x, _, i) => addRound(x, round({ at: day.getTime() + i })), s);
      expect(questsOf(game(full), day).quests.map((q) => q.state)).toEqual(['ready', 'ready', 'ready']);
    }
  });

  it('ignores what was done yesterday, and cannot be collected early', () => {
    const s = withRounds(8, { at: NOW.getTime() - 86_400_000 });
    const [first] = questsOf(game(s), NOW).quests;
    expect(first.value).toBe(0);
    expect(collectQuest(s, first.id, NOW)).toBe(s);
  });
});

describe('badges', () => {
  it('count progress made before there were badges', () => {
    const s: AppState = { ...createInitialState(), srs: Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`w${i}`, newCard(0)])) };
    const words = () => badgesOf(s, game(s), gameStreak(s, NOW)).find((b) => b.id === 'words')!;
    expect(words()).toMatchObject({ level: 2, value: 60, goal: 100, ready: { level: 1, coins: 10 } });
    const once = collectBadge(s, 'words', NOW);
    const twice = collectBadge(once, 'words', NOW);
    expect([game(once).coins, game(twice).coins]).toEqual([10, 30]);
    expect(collectBadge(twice, 'words', NOW)).toBe(twice);
    expect(toCollect(s, NOW) - toCollect(twice, NOW)).toBe(1);
  });
});

describe('the shop', () => {
  it('sells only what can be paid for', () => {
    expect(buyProblem(rich(79), 'shield', NOW)).toBe('coins');
    expect(buy(rich(79), 'shield', NOW)).toEqual(rich(79));
    expect(game(buy(rich(80), 'shield', NOW)).coins).toBe(0);
  });

  it('holds at most two shields, one flame of each color and one boost at a time', () => {
    let s = buy(buy(rich(1000), 'shield', NOW), 'shield', at(1));
    expect(buyProblem(s, 'shield', at(2))).toBe('full');
    s = buy(s, 'flame-jade', NOW);
    expect(buyProblem(s, 'flame-jade', NOW)).toBe('owned');
    s = buy(s, 'boost', NOW);
    expect(boostEnds(game(s), at(14).getTime())).toBe(NOW.getTime() + BOOST_MS);
    expect(buyProblem(s, 'boost', at(14))).toBe('running');
    expect(buyProblem(s, 'boost', at(15))).toBeNull();
  });
});

describe('several devices', () => {
  it('never pay the same quest twice, and add up their rounds', () => {
    const base = withRounds(8);
    const quest = questsOf(game(base), NOW).quests[0];
    const phone = collectQuest(addRound(base, round({ at: 1, xp: 7 })), quest.id, NOW);
    const laptop = collectQuest(base, quest.id, at(1));
    const merged = game(mergeStates(phone, laptop));
    expect(merged.coins).toBe(quest.coins);
    expect(merged.xp).toBe(8 * 15 + 7);
  });

  it('never show a negative balance after both spent the same coins', () => {
    const merged = mergeStates(buy(rich(120), 'shield', NOW), buy(rich(120), 'flame-sky', at(1)));
    expect(game(merged).coins).toBe(0);
  });

  it('drop rewards from before a reset and keep the ones after it', () => {
    const old = addRound(withRounds(1, { at: 100 }), round({ at: 300, xp: 9 }));
    expect(game(mergeStates(old, { ...createInitialState(), resetAt: 200 })).xp).toBe(9);
  });
});

it('saves a league week once, and pays only when there was someone to beat', () => {
  const result = { week: '2026-03-02', tier: 2, rank: 1, moved: 1, size: 12 };
  const s = addLeagueResult(createInitialState(), result, NOW);
  expect(game(s)).toMatchObject({ coins: 65, leagues: [{ week: '2026-03-02', tier: 2, rank: 1 }] });
  expect(addLeagueResult(s, result, NOW)).toBe(s);
  expect(game(addLeagueResult(createInitialState(), { ...result, size: 1, moved: 0 }, NOW)).coins).toBe(0);
});

describe('flashcard sets', () => {
  it('pay once a day, and only when they are ready-made', () => {
    const start = createInitialState();
    expect(addSet(start, undefined, NOW)).toBeNull();
    const paid = addSet(start, 'hsk1-food', NOW)!;
    expect(setPaid(readGame(paid.lessons), 'hsk1-food', NOW)).toBe(true);
    expect(addSet(paid, 'hsk1-food', NOW)).toBeNull();
    expect(addSet(paid, 'hsk1-time', NOW)).not.toBeNull();
    expect(addSet(paid, 'hsk1-food', new Date(NOW.getTime() + 86_400_000))).not.toBeNull();
  });

  it('have twenty different words of their level, and none share a word', () => {
    for (const set of DECK_SETS.zh) {
      expect(new Set(set.wordIds).size, set.name).toBe(20);
      expect(set.wordIds.filter((w) => CHINESE_VOCAB.levelOf(w) !== set.level), set.name).toEqual([]);
    }
    const all = DECK_SETS.zh.flatMap((s) => s.wordIds);
    expect(new Set(all).size).toBe(all.length);
  });
});
