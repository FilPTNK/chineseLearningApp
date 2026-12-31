-- Weekly leagues between real learners who chose to join.
-- XP is never sent as a number: it is added up here from the rounds each account has synced
-- (lesson_words, lesson_id 'game', lines 'r|time|kind|language|items|correct|xp'), with limits.
-- The browser can't read these tables. It only gets the caller's own group, through league().

create table if not exists public.league_players (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active boolean not null default true,
  tier smallint not null default 1 check (tier between 1 and 10)
);

create table if not exists public.league_groups (
  id bigint generated always as identity primary key,
  week date not null,
  tier smallint not null,
  settled boolean not null default false
);
create index if not exists league_groups_week on public.league_groups (week, tier);

create table if not exists public.league_members (
  user_id uuid not null references auth.users (id) on delete cascade,
  week date not null,
  group_id bigint not null references public.league_groups (id) on delete cascade,
  xp integer not null default 0,
  rank smallint,
  moved smallint,
  size smallint,
  primary key (user_id, week)
);
create index if not exists league_members_group on public.league_members (group_id);

alter table public.league_players enable row level security;
alter table public.league_groups enable row level security;
alter table public.league_members enable row level security;
revoke all on public.league_players, public.league_groups, public.league_members from public, anon, authenticated;

-- A week runs from Monday to Sunday, UTC. Counts one round a minute at most, 50 XP a round and 1,000 XP a day.
create or replace function public.league_xp(player uuid, week date, at timestamptz)
returns integer
language sql
stable
set search_path = ''
as $$
  with rounds as (
    select substring(word_id from '^r\|([0-9]{13})\|')::bigint as ms,
           substring(word_id from '^r\|[0-9]{13}\|[a-z]+\|[a-z]{2}\|[0-9]{1,6}\|[0-9]{0,6}\|([0-9]{1,4})$')::integer as xp
    from public.lesson_words
    where user_id = player and lesson_id = 'game'
  ), minutes as (
    select ms / 60000 as minute, max(least(xp, 50)) as xp
    from rounds
    where xp is not null
      and ms >= extract(epoch from week::timestamp at time zone 'utc') * 1000
      and ms < extract(epoch from (week + 7)::timestamp at time zone 'utc') * 1000
      and ms <= extract(epoch from at) * 1000 + 300000
    group by 1
  ), days as (
    select least(sum(xp), 1000) as xp from minutes group by minute / 1440
  )
  select coalesce(sum(xp), 0)::integer from days;
$$;

-- Closes a finished week for one group: final XP, places, and who moves. About a quarter moves up, at most seven;
-- in groups of ten or more about a sixth moves down, at most five. With fewer than three learners nobody moves.
create or replace function public.league_settle(closing bigint, at timestamptz)
returns void
language plpgsql
set search_path = ''
as $$
declare
  grp public.league_groups;
begin
  select * into grp from public.league_groups where id = closing for update;
  if grp.settled then
    return;
  end if;
  update public.league_members m set xp = public.league_xp(m.user_id, m.week, at) where m.group_id = closing;
  with places as (
    select user_id, m.xp, row_number() over (order by m.xp desc, user_id) as place, count(*) over () as total
    from public.league_members m
    where group_id = closing
  )
  update public.league_members m
  set rank = p.place,
      size = p.total,
      moved = case
        when p.total < 3 then 0
        when p.place <= least(7, ceil(p.total / 4.0)) and p.xp > 0 and grp.tier < 10 then 1
        when p.total >= 10 and p.place > p.total - least(5, p.total / 6) and grp.tier > 1 then -1
        else 0
      end
  from places p
  where m.group_id = closing and m.user_id = p.user_id;
  update public.league_players pl
  set tier = grp.tier + m.moved
  from public.league_members m
  where m.group_id = closing and pl.user_id = m.user_id;
  update public.league_groups set settled = true where id = closing;
end;
$$;

-- What one learner sees. Also closes their last week and gives them a group once they have XP this week.
create or replace function public.league_view(player uuid, at timestamptz)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  this_week date := date_trunc('week', at at time zone 'utc')::date;
  mine public.league_players;
  last public.league_members;
  last_tier smallint;
  grp bigint;
begin
  select * into mine from public.league_players where user_id = player;
  if mine.user_id is null or not mine.active then
    return jsonb_build_object('joined', false);
  end if;

  for grp in
    select m.group_id from public.league_members m join public.league_groups g on g.id = m.group_id
    where m.user_id = player and m.week < this_week and not g.settled
    order by m.week
  loop
    perform public.league_settle(grp, at);
  end loop;
  select * into mine from public.league_players where user_id = player;

  select m.group_id into grp from public.league_members m where m.user_id = player and m.week = this_week;
  if grp is null and public.league_xp(player, this_week, at) > 0 then
    -- One at a time for each league, so a group never grows past 30.
    perform pg_advisory_xact_lock(hashtextextended('league:' || this_week || ':' || mine.tier, 0));
    select g.id into grp
    from public.league_groups g left join public.league_members m on m.group_id = g.id
    where g.week = this_week and g.tier = mine.tier
    group by g.id
    having count(m.user_id) < 30
    order by g.id
    limit 1;
    if grp is null then
      insert into public.league_groups (week, tier) values (this_week, mine.tier) returning id into grp;
    end if;
    insert into public.league_members (user_id, week, group_id) values (player, this_week, grp)
    on conflict (user_id, week) do nothing;
  end if;

  select m.* into last from public.league_members m
  where m.user_id = player and m.week < this_week and m.rank is not null
  order by m.week desc limit 1;
  select g.tier into last_tier from public.league_groups g where g.id = last.group_id;

  return jsonb_build_object(
    'joined', true,
    'tier', mine.tier,
    'week', this_week,
    'ends', (extract(epoch from (this_week + 7)::timestamp at time zone 'utc') * 1000)::bigint,
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('name', r.name, 'xp', r.xp, 'me', r.me) order by r.xp desc, r.user_id)
      from (
        select m.user_id, coalesce(p.display_name, 'Learner') as name, public.league_xp(m.user_id, this_week, at) as xp, m.user_id = player as me
        from public.league_members m left join public.profiles p on p.user_id = m.user_id
        where m.group_id = grp
      ) r
    ), '[]'::jsonb),
    'last', case when last.user_id is null then null else jsonb_build_object(
      'week', last.week, 'tier', last_tier + last.moved, 'rank', last.rank, 'moved', last.moved, 'size', last.size
    ) end
  );
end;
$$;

revoke all on function public.league_xp(uuid, date, timestamptz) from public, anon, authenticated;
revoke all on function public.league_settle(bigint, timestamptz) from public, anon, authenticated;
revoke all on function public.league_view(uuid, timestamptz) from public, anon, authenticated;

-- The two calls the app makes, always about the caller.
create or replace function public.league()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  return public.league_view(auth.uid(), now());
end;
$$;

-- Joining shows the display name and weekly XP to the group. Leaving takes them away at once.
create or replace function public.league_join(joining boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  insert into public.league_players (user_id, active) values (auth.uid(), joining)
  on conflict (user_id) do update set active = excluded.active;
  if not joining then
    delete from public.league_members where user_id = auth.uid() and rank is null;
  end if;
  return public.league_view(auth.uid(), now());
end;
$$;
revoke all on function public.league() from public, anon, authenticated;
revoke all on function public.league_join(boolean) from public, anon, authenticated;
grant execute on function public.league(), public.league_join(boolean) to authenticated;
