-- The learner's own profile photo and cover, already shrunk by the browser. Kept in a table and not in file storage,
-- so that only the owner can ever read them and they go when the account is deleted.
create table if not exists public.profile_pictures (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  data text not null,
  primary key (user_id, kind)
);
alter table public.profile_pictures enable row level security;
create policy "own pictures" on public.profile_pictures
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.profile_pictures from anon, authenticated;
grant select, insert, update, delete on public.profile_pictures to authenticated;

-- Two kinds, so two rows an account at most; only real image data, and no more than the app sends.
alter table public.profile_pictures drop constraint if exists profile_pictures_limits;
alter table public.profile_pictures add constraint profile_pictures_limits check (
  kind in ('avatar', 'cover')
  and char_length(data) <= 400000
  and data ~ '^data:image/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$'
);
