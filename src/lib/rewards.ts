import { locale, plural, t } from './i18n';
import type { Language } from './language';
import type { AppState } from './storage';
import { dayKey, streakOf, type Streak } from './streak';

/**
 * XP, coins, daily quests, badges and the shop.
 *
 * Everything is a line in one log that only ever grows, kept with the lessons (`lessons.game`), so two devices merge
 * by joining their lines and it syncs like any lesson. Totals are worked out from the log, never stored: the same
 * quest collected on two devices counts once, and nothing is paid twice. The second field of a line is always the
 * time (ms), which merge.ts uses after a reset; the league on the server reads the `r` lines too.
 *
 *   r|at|kind|language|items|correct|xp     a finished round (correct is empty when nothing was graded)
 *   f|at|day|set                            a ready-made flashcard set paid for, once a day
 *   q|at|day|quest|coins                   a quest collected
 *   b|at|badge|level|coins                 a badge level collected
 *   s|at|item|price                         something bought
 *   l|at|week|tier|rank|coins              how a league week ended, with the league it led to
 */
export const GAME = 'game';

export type RoundKind = 'lesson' | 'review' | 'writing' | 'cards' | 'sounds';
export interface Round {
  at: number;
  kind: RoundKind;
  language: Language;
  items: number;
  /** Null when nothing was graded. */
  correct: number | null;
  xp: number;
}
export interface LeagueResult {
  week: string;
  tier: number;
  rank: number;
}
interface Purchase {
  at: number;
  item: string;
  price: number;
}

export interface Game {
  rounds: Round[];
  /** `day/set` of every flashcard set that was paid for. */
  sets: ReadonlySet<string>;
  /** `day/quest` of everything collected. */
  quests: ReadonlySet<string>;
  /** `badge/level` of everything collected. */
  badges: ReadonlySet<string>;
  bought: Purchase[];
  leagues: LeagueResult[];
  xp: number;
  coins: number;
}

export function readGame(lessons: AppState['lessons']): Game {
  const rounds: Round[] = [];
  const sets = new Set<string>();
  const quests = new Set<string>();
  const badges = new Set<string>();
  const bought: Purchase[] = [];
  const leagues = new Map<string, LeagueResult>();
  let coins = 0;
  for (const line of lessons[GAME]?.completedWordIds ?? []) {
    const [type, time, a, b, c, d, e] = line.split('|');
    const at = Number(time);
    if (type === 'r') {
      rounds.push({ at, kind: a as RoundKind, language: b as Language, items: Number(c), correct: d === '' ? null : Number(d), xp: Number(e) });
    } else if (type === 'f') {
      sets.add(`${a}/${b}`);
    } else if (type === 'q' && !quests.has(`${a}/${b}`)) {
      quests.add(`${a}/${b}`);
      coins += Number(c);
    } else if (type === 'b' && !badges.has(`${a}/${b}`)) {
      badges.add(`${a}/${b}`);
      coins += Number(c);
    } else if (type === 's') {
      bought.push({ at, item: a, price: Number(b) });
      coins -= Number(b);
    } else if (type === 'l' && !leagues.has(a)) {
      leagues.set(a, { week: a, tier: Number(b), rank: Number(c) });
      coins += Number(d);
    }
  }
  rounds.sort((x, y) => x.at - y.at);
  // Two devices can each spend the same coins while offline; the balance then waits at zero.
  return { rounds, sets, quests, badges, bought, leagues: [...leagues.values()], xp: rounds.reduce((sum, r) => sum + r.xp, 0), coins: Math.max(0, coins) };
}

function addLine(state: AppState, ...fields: (string | number)[]): AppState {
  const lines = state.lessons[GAME]?.completedWordIds ?? [];
  return { ...state, lessons: { ...state.lessons, [GAME]: { completedWordIds: [...lines, fields.join('|')] } } };
}

/** The streak, with the days its shields saved. */
export const gameStreak = (state: AppState, now: Date, game = readGame(state.lessons)): Streak =>
  streakOf(state.activity, now, game.bought.filter((p) => p.item === 'shield').map((p) => dayKey(new Date(p.at))));

// --- XP ---

const MOST_XP = 20;
const PERFECT_XP = 5;
export const BOOST_MS = 15 * 60_000;

const isPerfect = (r: Pick<Round, 'items' | 'correct'>) => r.items >= 5 && r.correct === r.items;

/** One XP for each right answer, from 5 to 20 a round, and 5 more when a round of five or more is perfect. */
export function xpFor(items: number, correct: number | null, boosted = false): number {
  if (items <= 0) return 0;
  const xp = Math.min(MOST_XP, Math.max(5, correct ?? items)) + (isPerfect({ items, correct }) ? PERFECT_XP : 0);
  return boosted ? xp * 2 : xp;
}

/** When the running double XP ends (ms), or 0. */
export function boostEnds(game: Game, now: number): number {
  const last = Math.max(0, ...game.bought.filter((p) => p.item === 'boost').map((p) => p.at));
  return last + BOOST_MS > now ? last + BOOST_MS : 0;
}

export const addRound = (state: AppState, r: Round): AppState =>
  r.xp > 0 ? addLine(state, 'r', r.at, r.kind, r.language, r.items, r.correct ?? '', r.xp) : state;

/** Whether a flashcard set has earned its XP today. */
export const setPaid = (game: Game, set: string, now: Date) => game.sets.has(`${dayKey(now)}/${set}`);

/** A round of flashcards: only a ready-made set earns XP, once a day. Null when it earns nothing. */
export const addSet = (state: AppState, set: string | undefined, now: Date): AppState | null =>
  !set || setPaid(readGame(state.lessons), set, now) ? null : addLine(state, 'f', now.getTime(), dayKey(now), set);

// --- Daily quests ---

interface QuestKind {
  id: string;
  title: string;
  goal: number;
  count: (rounds: Round[]) => number;
}
export interface Quest extends Omit<QuestKind, 'count'> {
  coins: number;
  value: number;
  state: 'open' | 'ready' | 'collected';
}

const xpOf = (rounds: Round[]) => rounds.reduce((sum, r) => sum + r.xp, 0);
const sharp = (rounds: Round[]) => rounds.filter((r) => r.items >= 5 && r.correct !== null && r.correct / r.items >= 0.9).length;
const xpQuest = (goal: number): QuestKind => ({ id: `xp${goal}`, title: t('Earn {0} XP', goal), goal, count: xpOf });
const roundQuest = (goal: number): QuestKind => ({ id: `rounds${goal}`, title: goal === 1 ? t('Finish a round') : t('Finish {0} rounds', goal), goal, count: (r) => r.length });
const sharpQuest = (goal: number): QuestKind => ({ id: `sharp${goal}`, title: goal === 1 ? t('Score 90% or more in a round') : t('Score 90% or more in {0} rounds', goal), goal, count: sharp });

/** One quest a day from each row: easy, medium, hard. Any kind of round counts, in any language. */
const QUESTS: { coins: number; pool: QuestKind[] }[] = [
  { coins: 10, pool: [roundQuest(1), xpQuest(15)] },
  { coins: 15, pool: [xpQuest(40), roundQuest(3), sharpQuest(1)] },
  { coins: 20, pool: [xpQuest(80), roundQuest(5), sharpQuest(3)] },
];
/** Collected once all three are. */
export const ALL_QUESTS = { id: 'all', coins: 15 };
export const MONTH_GOAL = 30;

/** The same number for the same day everywhere, so every device shows the same quests. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h ^ (h >>> 13)) >>> 0;
}

export interface DayQuests {
  quests: Quest[];
  /** The chest for finishing all three. */
  chest: Quest['state'];
}

export function questsOf(game: Game, now: Date): DayQuests {
  const day = dayKey(now);
  const rounds = game.rounds.filter((r) => dayKey(new Date(r.at)) === day);
  const quests = QUESTS.map(({ coins, pool }, i): Quest => {
    const { id, title, goal, count } = pool[hash(`${day}:${i}`) % pool.length];
    const value = Math.min(goal, count(rounds));
    return { id, title, goal, coins, value, state: game.quests.has(`${day}/${id}`) ? 'collected' : value >= goal ? 'ready' : 'open' };
  });
  const all = quests.every((q) => q.state === 'collected');
  return { quests, chest: game.quests.has(`${day}/${ALL_QUESTS.id}`) ? 'collected' : all ? 'ready' : 'open' };
}

export function collectQuest(state: AppState, id: string, now: Date): AppState {
  const { quests, chest } = questsOf(readGame(state.lessons), now);
  const quest = id === ALL_QUESTS.id ? { state: chest, coins: ALL_QUESTS.coins } : quests.find((q) => q.id === id);
  return quest?.state === 'ready' ? addLine(state, 'q', now.getTime(), dayKey(now), id, quest.coins) : state;
}

/** Quests collected in each month (YYYY-MM), without the chests. */
export function questMonths(game: Game): Map<string, number> {
  const months = new Map<string, number>();
  for (const key of game.quests) {
    if (key.endsWith(`/${ALL_QUESTS.id}`)) continue;
    const month = key.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + 1);
  }
  return months;
}

// --- Badges ---

export type BadgeIcon = 'flame' | 'bolt' | 'book' | 'cards' | 'target' | 'gift' | 'sound' | 'globe' | 'trophy';
interface BadgeKind {
  id: string;
  title: string;
  icon: BadgeIcon;
  levels: number[];
  /** What the next level asks for. */
  ask: (n: number) => string;
  count: (state: AppState, game: Game, streak: Streak) => number;
}
const isLessonCard = (id: string) => /^(zh|ko):lesson:/.test(id);

const BADGES: BadgeKind[] = [
  { id: 'streak', title: t('Keeper of the flame'), icon: 'flame', levels: [3, 7, 14, 30, 60, 100, 365], ask: (n) => t('Reach a {0}-day streak', n), count: (_, __, streak) => streak.best },
  { id: 'xp', title: t('Bright spark'), icon: 'bolt', levels: [100, 500, 1000, 2500, 5000, 10000, 20000], ask: (n) => t('Earn {0} XP', n.toLocaleString(locale('en'))), count: (_, game) => game.xp },
  { id: 'words', title: t('Word collector'), icon: 'cards', levels: [10, 50, 100, 250, 500, 1000, 2000], ask: (n) => t('Learn {0}', plural(n, 'word')), count: (s) => Object.keys(s.srs).filter((id) => !isLessonCard(id)).length },
  { id: 'lessons', title: t('Path finder'), icon: 'book', levels: [1, 5, 15, 30, 60, 100, 200], ask: (n) => t('Complete {0}', plural(n, 'lesson')), count: (s) => Object.keys(s.srs).filter(isLessonCard).length },
  { id: 'perfect', title: t('Steady hand'), icon: 'target', levels: [1, 5, 15, 40, 100], ask: (n) => t('Finish {0} without a mistake', plural(n, 'round')), count: (_, game) => game.rounds.filter(isPerfect).length },
  { id: 'quests', title: t('Quest seeker'), icon: 'gift', levels: [1, 10, 30, 100, 300], ask: (n) => t('Collect {0}', plural(n, 'daily quest')), count: (_, game) => [...questMonths(game).values()].reduce((a, b) => a + b, 0) },
  { id: 'sounds', title: t('Keen ear'), icon: 'sound', levels: [1, 5, 20, 50], ask: (n) => t('Finish {0} in Chinese', plural(n, 'listening round')), count: (_, game) => game.rounds.filter((r) => r.kind === 'sounds').length },
  { id: 'two', title: t('Two worlds'), icon: 'globe', levels: [1, 10, 50], ask: (n) => t('Finish {0} in both Chinese and Korean', plural(n, 'round')), count: (_, game) => Math.min(...(['zh', 'ko'] as const).map((l) => game.rounds.filter((r) => r.language === l).length)) },
  { id: 'league', title: t('League climber'), icon: 'trophy', levels: [2, 4, 6, 8, 10], ask: (n) => t('Reach the {0} League', LEAGUES[n - 1]), count: (_, game) => Math.max(1, ...game.leagues.map((l) => l.tier)) },
];

export interface Badge {
  id: string;
  title: string;
  icon: BadgeIcon;
  /** Levels reached and levels there are. */
  level: number;
  levels: number;
  value: number;
  /** What the next level needs, or the last one when all are done. */
  goal: number;
  ask: string;
  /** The lowest level reached but not collected yet. */
  ready: { level: number; coins: number } | null;
}

const badgeCoins = (level: number) => level * 10;

export function badgesOf(state: AppState, game: Game, streak: Streak): Badge[] {
  return BADGES.map(({ id, title, icon, levels, ask, count }) => {
    const value = count(state, game, streak);
    const level = levels.filter((n) => value >= n).length;
    const goal = levels[Math.min(level, levels.length - 1)];
    const waiting = levels.findIndex((_, i) => i < level && !game.badges.has(`${id}/${i + 1}`)) + 1;
    return { id, title, icon, level, levels: levels.length, value, goal, ask: ask(goal), ready: waiting ? { level: waiting, coins: badgeCoins(waiting) } : null };
  });
}

export function collectBadge(state: AppState, id: string, now: Date): AppState {
  const game = readGame(state.lessons);
  const ready = badgesOf(state, game, gameStreak(state, now, game)).find((b) => b.id === id)?.ready;
  return ready ? addLine(state, 'b', now.getTime(), id, ready.level, ready.coins) : state;
}

// --- Shop ---

export const FLAMES = ['jade', 'sky', 'plum'] as const;
export type FlameColor = (typeof FLAMES)[number];
export const MAX_SHIELDS = 2;
export const PRICES = { shield: 80, boost: 40, 'flame-jade': 120, 'flame-sky': 120, 'flame-plum': 120 } as const;
export type ShopItem = keyof typeof PRICES;

export const owns = (game: Game, item: ShopItem) => game.bought.some((p) => p.item === item);

/** Why something can't be bought now, or null when it can. */
export function buyProblem(state: AppState, item: ShopItem, now: Date): 'full' | 'running' | 'owned' | 'coins' | null {
  const game = readGame(state.lessons);
  if (item === 'shield' && gameStreak(state, now, game).shields >= MAX_SHIELDS) return 'full';
  if (item === 'boost' && boostEnds(game, now.getTime())) return 'running';
  if (item.startsWith('flame-') && owns(game, item)) return 'owned';
  return game.coins < PRICES[item] ? 'coins' : null;
}

export const buy = (state: AppState, item: ShopItem, now: Date): AppState =>
  buyProblem(state, item, now) ? state : addLine(state, 's', now.getTime(), item, PRICES[item]);

// --- Leagues ---

export const LEAGUES = [t('Bamboo'), t('Paper'), t('Ink'), t('Silk'), t('Bronze'), t('Silver'), t('Gold'), t('Amber'), t('Jade'), t('Globe')];

/** Coins for how a week ended: the first three places, and 15 more for moving up. Groups under three win nothing. */
export const leagueCoins = (rank: number, moved: number, size: number) =>
  size < 3 ? 0 : ([50, 30, 20][rank - 1] ?? 0) + (moved > 0 ? 15 : 0);

/** Saves the result of a finished week once. `tier` is the league it led to. */
export function addLeagueResult(state: AppState, result: LeagueResult & { moved: number; size: number }, now: Date): AppState {
  if (readGame(state.lessons).leagues.some((l) => l.week === result.week)) return state;
  return addLine(state, 'l', now.getTime(), result.week, result.tier, result.rank, leagueCoins(result.rank, result.moved, result.size));
}

/** How many things wait to be collected. */
export function toCollect(state: AppState, now: Date): number {
  const game = readGame(state.lessons);
  const { quests, chest } = questsOf(game, now);
  return quests.filter((q) => q.state === 'ready').length + (chest === 'ready' ? 1 : 0) + badgesOf(state, game, gameStreak(state, now, game)).filter((b) => b.ready).length;
}
