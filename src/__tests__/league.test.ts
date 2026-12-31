// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { addRound, GAME } from '../lib/rewards';
import { createInitialState } from '../lib/storage';

const MONDAY = Date.UTC(2027, 0, 4);
const HOUR = 3_600_000;
const WEEK = 168 * HOUR;
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;

interface View {
  joined: boolean;
  tier: number;
  week: string;
  ends: number;
  members: { name: string; xp: number; me: boolean }[];
  last: { week: string; tier: number; rank: number; moved: number; size: number } | null;
}
let db: PGlite;

async function as<T>(user: number | null, sql: string): Promise<T[]> {
  await db.exec(`select set_config('test.uid', '${user === null ? '' : id(user)}', false); set role ${user === null ? 'anon' : 'authenticated'};`);
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec('reset role;');
  }
}
/** What `user` sees at a moment (ms). */
const view = async (user: number, ms: number) =>
  (await db.query<{ v: View }>(`select public.league_view('${id(user)}', to_timestamp(${ms / 1000})) as v`)).rows[0].v;
/** Syncs one round exactly as the app writes it. */
async function play(user: number, at: number, xp: number) {
  const line = addRound(createInitialState(), { at, kind: 'lesson', language: 'zh', items: 10, correct: null, xp }).lessons[GAME].completedWordIds[0];
  await as(user, `insert into lesson_words (lesson_id, word_id) values ('${GAME}', '${line}')`);
}
async function newPlayers(from: number, count: number) {
  for (let n = from; n < from + count; n++) {
    await db.exec(`insert into auth.users values ('${id(n)}', '{"display_name":"P${n}"}')`);
    await as(n, 'select league_join(true)');
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `);
  const setup = readFileSync('supabase/setup.sql', 'utf8');
  await db.exec(setup);
  await db.exec(setup);
}, 60_000);
afterAll(() => db?.close());
beforeEach(() => db.exec('delete from auth.users; delete from public.league_groups;'));

it('keeps the tables and inner functions away from the browser', async () => {
  await newPlayers(1, 1);
  for (const sql of [
    'select * from league_players',
    'select * from league_members',
    'select * from league_groups',
    `select league_view('${id(1)}', now())`,
    `select league_settle(1, now())`,
    `select league_xp('${id(1)}', '2027-01-04', now())`,
    `update league_players set tier = 10`,
  ]) {
    await expect(as(1, sql)).rejects.toThrow(/permission denied/);
  }
  await expect(as(null, 'select league()')).rejects.toThrow(/permission denied/);
  await expect(as(null, 'select league_join(true)')).rejects.toThrow(/permission denied/);
});

it('shows nobody who has not joined, and places a learner after the first round', async () => {
  await db.exec(`insert into auth.users values ('${id(9)}', '{}')`);
  await play(9, MONDAY + HOUR, 20);
  expect(await view(9, MONDAY + 2 * HOUR)).toEqual({ joined: false });
  await newPlayers(1, 2);
  expect((await view(1, MONDAY + HOUR)).members).toEqual([]);
  await play(1, MONDAY + HOUR, 15);
  await play(2, MONDAY + HOUR, 20);
  await view(1, MONDAY + 2 * HOUR);
  expect(await view(2, MONDAY + 2 * HOUR)).toEqual({
    joined: true,
    tier: 1,
    week: '2027-01-04',
    ends: MONDAY + WEEK,
    members: [
      { name: 'P2', xp: 20, me: true },
      { name: 'P1', xp: 15, me: false },
    ],
    last: null,
  });
});

it('limits XP by round, minute and day, and ignores other weeks, the future and nonsense', async () => {
  await newPlayers(1, 1);
  const xp = async () => (await view(1, MONDAY + 30 * HOUR)).members[0]?.xp ?? 0;
  await play(1, MONDAY - 1, 20);
  await play(1, MONDAY + 40 * HOUR, 20);
  await as(1, `insert into lesson_words (lesson_id, word_id) values ('game', 'r|x|lesson|zh|1||50'), ('game', 'r|${MONDAY + 1}|lesson|zh|1||-5'), ('hsk1-1', 'r|${MONDAY + 1}|lesson|zh|1||50')`);
  expect(await xp()).toBe(0);
  await play(1, MONDAY + HOUR, 9999);
  expect(await xp()).toBe(50);
  await play(1, MONDAY + HOUR + 1000, 40);
  expect(await xp()).toBe(50);
  for (let m = 1; m <= 30; m++) await play(1, MONDAY + HOUR + m * 60_000, 50);
  expect(await xp()).toBe(1000);
  await play(1, MONDAY + 25 * HOUR, 20);
  expect(await xp()).toBe(1020);
});

it('moves the best up and the last down when the week is over', async () => {
  await newPlayers(1, 12);
  await db.exec('update public.league_players set tier = 3');
  for (let n = 1; n <= 12; n++) {
    await play(n, MONDAY + n * 60_000, n * 4);
    await view(n, MONDAY + HOUR);
  }
  const next = MONDAY + WEEK + HOUR;
  expect((await view(12, next)).last).toEqual({ week: '2027-01-04', tier: 4, rank: 1, moved: 1, size: 12 });
  expect(await view(10, next)).toMatchObject({ tier: 4, last: { rank: 3, moved: 1 } });
  expect(await view(9, next)).toMatchObject({ tier: 3, last: { rank: 4, moved: 0 } });
  expect(await view(3, next)).toMatchObject({ tier: 3, last: { rank: 10, moved: 0 } });
  expect(await view(2, next)).toMatchObject({ tier: 2, last: { rank: 11, moved: -1 } });
  // A late round doesn't change a week that is closed, and asking again moves nobody twice.
  await play(1, MONDAY + 5 * HOUR, 50);
  expect(await view(1, next)).toMatchObject({ tier: 2, last: { rank: 12 } });
  expect(await view(12, next)).toMatchObject({ tier: 4 });
});

it('moves nobody in a group of one or two', async () => {
  await newPlayers(1, 2);
  for (const n of [1, 2]) {
    await play(n, MONDAY + n * 60_000, 10);
    await view(n, MONDAY + HOUR);
  }
  expect(await view(1, MONDAY + WEEK + HOUR)).toMatchObject({ tier: 1, last: { moved: 0, size: 2 } });
});

it('opens a second group after 30 learners', async () => {
  await newPlayers(1, 31);
  for (let n = 1; n <= 31; n++) {
    await play(n, MONDAY + n * 60_000, 5);
    await view(n, MONDAY + HOUR);
  }
  expect((await view(1, MONDAY + HOUR)).members).toHaveLength(30);
  expect((await view(31, MONDAY + HOUR)).members).toHaveLength(1);
}, 30_000);

it('takes a learner out at once when they leave or delete their account', async () => {
  await newPlayers(1, 3);
  const now = Date.now();
  for (const n of [1, 2, 3]) {
    await play(n, now, 10);
    await as(n, 'select league()');
  }
  expect((await view(3, now)).members).toHaveLength(3);
  expect(await as(1, 'select league_join(false) as v')).toEqual([{ v: { joined: false } }]);
  await as(2, 'select delete_account()');
  expect((await view(3, now)).members.map((m) => m.name)).toEqual(['P3']);
});
