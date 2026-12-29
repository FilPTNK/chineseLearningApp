-- Accounts for real users: profile details, account deletion, and limits on what one account can store.

-- Profile details. display_name and created_at are filled in by the server, never by the browser.
alter table public.profiles
  add column if not exists display_name text,
  add column if not exists language text,
  add column if not exists created_at timestamptz not null default now();

-- Every new account gets a profile. The name comes from sign-up (display_name) or Google (full_name, name).
create or replace function public.sync_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  chosen text := left(coalesce(
    nullif(btrim(meta ->> 'display_name'), ''),
    nullif(btrim(meta ->> 'full_name'), ''),
    nullif(btrim(meta ->> 'name'), '')
  ), 40);
begin
  insert into public.profiles (user_id, display_name)
  values (new.id, chosen)
  on conflict (user_id) do update set display_name = excluded.display_name;
  return new;
end;
$$;
revoke all on function public.sync_profile() from public, anon, authenticated;

drop trigger if exists sync_profile on auth.users;
create trigger sync_profile
  after insert or update of raw_user_meta_data on auth.users
  for each row execute function public.sync_profile();

-- Accounts made before this migration.
insert into public.profiles (user_id, display_name)
select id, left(coalesce(
  nullif(btrim(raw_user_meta_data ->> 'display_name'), ''),
  nullif(btrim(raw_user_meta_data ->> 'full_name'), ''),
  nullif(btrim(raw_user_meta_data ->> 'name'), '')
), 40)
from auth.users
on conflict (user_id) do update set display_name = excluded.display_name;

-- Deletes the caller's own account. Every table cascades from auth.users.
create or replace function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_account() from public, anon, authenticated;
grant execute on function public.delete_account() to authenticated;

-- Signed-out visitors get nothing, and the browser can only write the profile columns it owns.
revoke all
  on public.profiles, public.cards, public.lesson_words, public.daily_activity, public.decks
  from anon, authenticated;
grant select, insert, update, delete
  on public.cards, public.lesson_words, public.daily_activity, public.decks
  to authenticated;
grant select on public.profiles to authenticated;
grant insert (user_id, settings, settings_updated_at, reset_at, language),
      update (user_id, settings, settings_updated_at, reset_at, language)
  on public.profiles to authenticated;

-- Size limits per row, far above what the app writes.
alter table public.profiles drop constraint if exists profiles_limits;
alter table public.profiles add constraint profiles_limits check (
  octet_length(settings::text) <= 10000 and (language is null or language ~ '^[a-z]{2,8}$')
);
alter table public.cards drop constraint if exists cards_limits;
alter table public.cards add constraint cards_limits check (
  char_length(word_id) between 1 and 200 and reviews >= 0 and lapses >= 0
);
alter table public.lesson_words drop constraint if exists lesson_words_limits;
alter table public.lesson_words add constraint lesson_words_limits check (
  char_length(lesson_id) between 1 and 200 and char_length(word_id) between 1 and 200
);
alter table public.daily_activity drop constraint if exists daily_activity_limits;
alter table public.daily_activity add constraint daily_activity_limits check (count between 0 and 1000000);
alter table public.decks drop constraint if exists decks_limits;
alter table public.decks add constraint decks_limits check (
  char_length(deck_id) between 1 and 100
  and char_length(name) <= 200
  and octet_length(array_to_json(word_ids)::text) <= 1000000
);

-- Row limits per account. The whole app has about 30,000 words.
create or replace function public.enforce_row_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  over_limit boolean;
begin
  execute format(
    'select exists (
       select 1 from (select distinct user_id from added) u
       where (select count(*) from %I.%I t where t.user_id = u.user_id) > $1
     )', tg_table_schema, tg_table_name)
  into over_limit
  using tg_argv[0]::bigint;
  if over_limit then
    raise exception 'This account has reached its storage limit';
  end if;
  return null;
end;
$$;
revoke all on function public.enforce_row_limit() from public, anon, authenticated;

drop trigger if exists row_limit on public.cards;
create trigger row_limit after insert on public.cards
  referencing new table as added for each statement execute function public.enforce_row_limit(100000);
drop trigger if exists row_limit on public.lesson_words;
create trigger row_limit after insert on public.lesson_words
  referencing new table as added for each statement execute function public.enforce_row_limit(100000);
drop trigger if exists row_limit on public.daily_activity;
create trigger row_limit after insert on public.daily_activity
  referencing new table as added for each statement execute function public.enforce_row_limit(20000);
drop trigger if exists row_limit on public.decks;
create trigger row_limit after insert on public.decks
  referencing new table as added for each statement execute function public.enforce_row_limit(2000);
