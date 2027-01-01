// @vitest-environment node
import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';

/** The SQL people paste into Supabase, run on a real Postgres with a stand-in for Supabase's auth schema. */
const setup = readFileSync('supabase/setup.sql', 'utf8');
const A = '00000000-0000-0000-0000-00000000000a';
const B = '00000000-0000-0000-0000-00000000000b';
const TABLES = ['profiles', 'cards', 'lesson_words', 'daily_activity', 'decks', 'profile_pictures'];

let db: PGlite;

/** Runs SQL the way the API does for a logged-in user (or a visitor, with null). */
async function as<T>(userId: string | null, sql: string): Promise<T[]> {
  await db.exec(`select set_config('test.uid', '${userId ?? ''}', false); set role ${userId ? 'authenticated' : 'anon'};`);
  try {
    return (await db.query<T>(sql)).rows;
  } finally {
    await db.exec('reset role;');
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
    -- Older Supabase projects grant everything by default; the script must take that back.
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;
  `);
  await db.exec(setup);
  await db.exec(setup); // pasting it twice is fine
  await db.exec(`insert into auth.users values ('${A}', '{"display_name":"  An  "}'), ('${B}', '{"full_name":"Binh"}')`);
  for (const id of [A, B]) {
    await as(id, `insert into cards (word_id, box, next_due) values ('你好', 1, 0)`);
    await as(id, `insert into lesson_words (lesson_id, word_id) values ('hsk1-1', '你好')`);
    await as(id, `insert into daily_activity (day, count) values ('2026-12-25', 3)`);
    await as(id, `insert into decks (deck_id, name, created_at, updated_at) values ('d', 'Food', 0, 0)`);
    await as(id, `insert into profile_pictures (kind, data) values ('avatar', 'data:image/jpeg;base64,AAAA')`);
  }
}, 60_000);

afterAll(() => db?.close());

it('contains every migration', () => {
  for (const name of readdirSync('supabase/migrations')) {
    const sql = readFileSync(`supabase/migrations/${name}`, 'utf8').replace(/\r\n/g, '\n').trim();
    expect(setup.replace(/^drop policy if exists .*\n(?=create policy)/gm, '')).toContain(sql);
  }
});

it('makes a profile with the chosen or Google name, and follows a rename', async () => {
  expect(await as(A, 'select display_name from profiles')).toEqual([{ display_name: 'An' }]);
  expect(await as(B, 'select display_name from profiles')).toEqual([{ display_name: 'Binh' }]);
  await db.exec(`update auth.users set raw_user_meta_data = '{"display_name":"Anh"}' where id = '${A}'`);
  expect(await as(A, 'select display_name from profiles')).toEqual([{ display_name: 'Anh' }]);
});

describe.each(TABLES)('%s', (table) => {
  it('shows an account only its own rows', async () => {
    const rows = await as<{ user_id: string }>(A, `select user_id from ${table}`);
    expect(rows).toEqual([{ user_id: A }]);
  });

  it('gives visitors nothing', async () => {
    await expect(as(null, `select * from ${table}`)).rejects.toThrow(/permission denied/);
  });

  it('ignores deletes aimed at another account', async () => {
    if (table === 'profiles') await expect(as(A, `delete from ${table}`)).rejects.toThrow(/permission denied/);
    else expect(await as(A, `delete from ${table} where user_id = '${B}' returning user_id`)).toEqual([]);
    expect(await as(B, `select user_id from ${table}`)).toHaveLength(1);
  });
});

it('cannot write rows for, or change rows of, another account', async () => {
  await expect(as(A, `insert into cards (user_id, word_id, box, next_due) values ('${B}', '坏', 1, 0)`)).rejects.toThrow(/row-level security/);
  await expect(as(A, `update cards set user_id = '${B}'`)).rejects.toThrow(/row-level security/);
  expect(await as(A, `update decks set name = 'x' where user_id = '${B}' returning name`)).toEqual([]);
  expect(await as(A, `update profiles set reset_at = 9 where user_id = '${B}' returning reset_at`)).toEqual([]);
});

it('lets the app save its own profile fields, but not the ones the server fills in', async () => {
  await as(A, `insert into profiles (user_id, settings, settings_updated_at, reset_at) values ('${A}', '{"dailyGoal":20}', 5, 0)
    on conflict (user_id) do update set user_id = excluded.user_id, settings = excluded.settings, settings_updated_at = excluded.settings_updated_at, reset_at = excluded.reset_at`);
  await as(A, `insert into profiles (user_id, language) values ('${A}', 'ko')
    on conflict (user_id) do update set user_id = excluded.user_id, language = excluded.language`);
  expect(await as(A, 'select settings, language from profiles')).toEqual([{ settings: { dailyGoal: 20 }, language: 'ko' }]);
  await expect(as(A, `update profiles set created_at = now()`)).rejects.toThrow(/permission denied/);
});

it('refuses oversized rows and too many rows', async () => {
  await expect(as(A, `insert into cards (word_id, box, next_due) values (repeat('x', 201), 1, 0)`)).rejects.toThrow(/cards_limits/);
  await expect(as(A, `insert into decks (deck_id, name, created_at, updated_at) values ('e', repeat('x', 201), 0, 0)`)).rejects.toThrow(/decks_limits/);
  await expect(
    as(A, `insert into decks (deck_id, name, created_at, updated_at) select 'n' || i, 'n', 0, 0 from generate_series(1, 2000) i`),
  ).rejects.toThrow(/storage limit/);
  expect(await as(A, 'select 1 from decks')).toHaveLength(1);
});

it('takes only pictures of a reasonable size, one of each kind', async () => {
  const save = (kind: string, data: string) =>
    as(A, `insert into profile_pictures (kind, data) values ('${kind}', '${data}') on conflict (user_id, kind) do update set data = excluded.data`);
  await save('avatar', 'data:image/jpeg;base64,BBBB');
  expect(await as(A, 'select data from profile_pictures')).toEqual([{ data: 'data:image/jpeg;base64,BBBB' }]);
  for (const [kind, data] of [['other', 'data:image/jpeg;base64,AAAA'], ['cover', 'data:image/svg+xml;base64,AAAA'], ['cover', `data:image/jpeg;base64,${'A'.repeat(400_000)}`]])
    await expect(save(kind, data)).rejects.toThrow(/profile_pictures_limits/);
});

it('deletes only the caller’s account, with everything in it', async () => {
  await expect(as(null, 'select delete_account()')).rejects.toThrow(/permission denied/);
  await as(A, 'select delete_account()');
  for (const table of TABLES) {
    expect((await db.query(`select user_id from ${table}`)).rows).toEqual([{ user_id: B }]);
  }
  expect((await db.query('select id from auth.users')).rows).toEqual([{ id: B }]);
});
