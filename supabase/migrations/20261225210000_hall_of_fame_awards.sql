-- Hall of Fame awards: the player and team of the month, the season (Jan-Apr, May-Aug, Sep-Dec) and the year, for the
-- country, each division and each area.
--
-- * When a period ends, a job stores its five best players and two best teams for every place. They do not change after
--   that, even if a result is corrected, reaches the server late, or a player moves, so nobody votes on a moving list.
-- * System pick: the best player by MVP points (1 per run, 20 per wicket, plus the batting average after 3 innings).
--   Fan pick: the nominee with the most votes; level votes go to the better placed one.
-- * Voting is open for the 7 days after a period ends. A person has one vote per nominee, may vote for several, and may
--   take a vote back. Nobody can vote for themselves. Nobody can read who voted for whom. Teams are not voted on.
-- * The matches that count are those of the leaderboards. Days are days in Bangladesh.

create table public.hall_periods (
  kind text not null check (kind in ('month', 'season', 'year')),
  starts_on date not null,
  stored_at timestamptz not null default now(),
  primary key (kind, starts_on)
);
-- `scope` is 'country', the name of a division, or the id of an area.
create table public.hall_players (
  kind text not null, starts_on date not null, scope text not null,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  place int not null, points numeric not null, average numeric, runs int not null, wickets int not null, matches int not null,
  team_name text,
  primary key (kind, starts_on, scope, profile_id),
  foreign key (kind, starts_on) references public.hall_periods on delete cascade
);
create index hall_players_profile_idx on public.hall_players (profile_id);
create table public.hall_teams (
  kind text not null, starts_on date not null, scope text not null,
  team_id uuid not null references public.teams (id) on delete cascade,
  place int not null, matches int not null, wins int not null, runs int not null, wickets int not null,
  primary key (kind, starts_on, scope, team_id),
  foreign key (kind, starts_on) references public.hall_periods on delete cascade
);
create index hall_teams_team_idx on public.hall_teams (team_id);
create table public.hall_votes (
  kind text not null, starts_on date not null, scope text not null, profile_id uuid not null,
  voter_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (voter_id <> profile_id),
  primary key (kind, starts_on, scope, profile_id, voter_id),
  foreign key (kind, starts_on, scope, profile_id) references public.hall_players on delete cascade
);
create index hall_votes_voter_idx on public.hall_votes (voter_id);
-- Reached only through the functions below.
alter table public.hall_periods enable row level security;
alter table public.hall_players enable row level security;
alter table public.hall_teams enable row level security;
alter table public.hall_votes enable row level security;
revoke all on public.hall_periods, public.hall_players, public.hall_teams, public.hall_votes from public, anon, authenticated;

create function public.hall_today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Dhaka')::date $$;

-- The period `p_back` before the running one (0). `ends_on` is the first day after it.
create function public.hall_period(p_kind text, p_back int, out starts_on date, out ends_on date)
language sql stable set search_path = '' as $$
  select (x.first - p_back * x.length)::date, (x.first - p_back * x.length + x.length)::date
  from (select case p_kind when 'month' then date_trunc('month', d.day) when 'year' then date_trunc('year', d.day)
      else date_trunc('year', d.day) + interval '4 months' * ((extract(month from d.day)::int - 1) / 4) end as first,
    case p_kind when 'month' then interval '1 month' when 'year' then interval '1 year' else interval '4 months' end as length
    from (select public.hall_today()::timestamp as day) d) x;
$$;

-- The best five players of every place for the matches finished from `p_from` up to, not including, `p_to`.
create function public.hall_rank_players(p_from date, p_to date)
returns table (scope text, place int, profile_id uuid, points numeric, average numeric, runs int, wickets int, matches int, team_name text)
language sql stable set search_path = '' as $$
  with ms as materialized (
    select m.id, m.team_a_name, m.team_b_name, m.completed_at,
      public.team_category(f.home_team_id) = 'regular' as a_counts, public.team_category(f.away_team_id) = 'regular' as b_counts
    from public.matches m
    join public.tournament_fixtures f on f.match_id = m.id and f.tournament_id = m.tournament_id and f.status = 'scheduled'
    join public.tournaments t on t.id = m.tournament_id and t.deleted_at is null
    where m.status = 'completed' and m.tournament_id is not null
      and m.completed_at >= p_from::timestamp at time zone 'Asia/Dhaka' and m.completed_at < p_to::timestamp at time zone 'Asia/Dhaka'
  ), totals as (
    select p.profile_id, count(*)::int as matches, sum(s.runs)::int as runs, sum(s.wickets)::int as wickets,
      count(*) filter (where s.batted) as innings, count(*) filter (where s.batted and not s.not_out) as outs,
      (array_agg(case p.side when 'a' then ms.team_a_name else ms.team_b_name end order by ms.completed_at desc))[1] as team_name
    from ms
    join public.match_players p on p.match_id = ms.id and (p.in_playing_xi or p.came_on)
      and case p.side when 'a' then ms.a_counts else ms.b_counts end
    join public.match_player_stats s on s.match_id = p.match_id and s.key = p.key
    where p.profile_id is not null and account_private.discoverable(p.profile_id)
    group by p.profile_id
  ), scored as (
    select x.*, case when x.innings >= 3 then x.runs::numeric / nullif(x.outs, 0) end as average from totals x
  ), placed as (
    select w.scope, s.*, s.runs + 20 * s.wickets + coalesce(s.average, 0) as points,
      row_number() over (partition by w.scope
        order by s.runs + 20 * s.wickets + coalesce(s.average, 0) desc, s.matches, pr.full_name, s.profile_id) as place
    from scored s
    join public.profiles pr on pr.id = s.profile_id
    left join public.areas a on a.id = pr.area_id
    cross join lateral (values ('country'), (a.division), (a.id::text)) w (scope)
    where s.runs + s.wickets > 0 and w.scope is not null
  )
  select p.scope, p.place::int, p.profile_id, round(p.points, 2), round(p.average, 2), p.runs, p.wickets, p.matches, p.team_name
  from placed p where p.place <= 5;
$$;

-- The best two teams of every place: most wins, then fewer matches, then more runs.
create function public.hall_rank_teams(p_from date, p_to date)
returns table (scope text, place int, team_id uuid, matches int, wins int, runs int, wickets int)
language sql stable set search_path = '' as $$
  with record as (
    select x.team_id, count(*)::int as matches, count(*) filter (where m.winner_side = x.side)::int as wins,
      coalesce(sum(x.runs), 0)::int as runs, coalesce(sum(x.wickets), 0)::int as wickets
    from public.matches m
    join public.tournament_fixtures f on f.match_id = m.id and f.tournament_id = m.tournament_id and f.status = 'scheduled'
    join public.tournaments t on t.id = m.tournament_id and t.deleted_at is null
    cross join lateral (values (f.home_team_id, 'a', m.team_a_runs, m.team_b_wickets),
      (f.away_team_id, 'b', m.team_b_runs, m.team_a_wickets)) x (team_id, side, runs, wickets)
    where m.status = 'completed' and m.tournament_id is not null and x.team_id is not null
      and m.completed_at >= p_from::timestamp at time zone 'Asia/Dhaka' and m.completed_at < p_to::timestamp at time zone 'Asia/Dhaka'
    group by x.team_id
  ), placed as (
    select w.scope, r.*, row_number() over (partition by w.scope order by r.wins desc, r.matches, r.runs desc, t.name, t.id) as place
    from record r
    join public.teams t on t.id = r.team_id
    left join public.team_members o on o.team_id = t.id and o.role = 'owner'
    left join public.profiles pr on pr.id = o.profile_id
    left join public.areas a on a.id = coalesce(t.area_id, pr.area_id)
    cross join lateral (values ('country'), (a.division), (a.id::text)) w (scope)
    where r.wins > 0 and w.scope is not null and public.team_category(t.id) = 'regular'
  )
  select p.scope, p.place::int, p.team_id, p.matches, p.wins, p.runs, p.wickets from placed p where p.place <= 2;
$$;

-- Stores every finished period not stored yet, back to the first tournament match. Safe to run again at any time.
create function public.store_hall_of_fame() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_first date := (select (min(completed_at) at time zone 'Asia/Dhaka')::date from public.matches
    where status = 'completed' and tournament_id is not null);
  v_kind text;
  v_back int;
  v_period record;
begin
  foreach v_kind in array array['month', 'season', 'year'] loop
    v_back := 1;
    loop
      select * into v_period from public.hall_period(v_kind, v_back);
      exit when v_first is null or v_period.ends_on <= v_first or v_back > 120;
      insert into public.hall_periods (kind, starts_on) values (v_kind, v_period.starts_on) on conflict do nothing;
      if found then
        insert into public.hall_players (kind, starts_on, scope, place, profile_id, points, average, runs, wickets, matches, team_name)
          select v_kind, v_period.starts_on, r.* from public.hall_rank_players(v_period.starts_on, v_period.ends_on) r;
        insert into public.hall_teams (kind, starts_on, scope, place, team_id, matches, wins, runs, wickets)
          select v_kind, v_period.starts_on, r.* from public.hall_rank_teams(v_period.starts_on, v_period.ends_on) r;
      end if;
      v_back := v_back + 1;
    end loop;
  end loop;
end;
$$;

-- One period for one place. `status`: 'running' (worked out now, no votes yet), 'voting' or 'final'.
create function public.hall_of_fame(p_kind text, p_back int default 1, p_division text default null, p_area_id int default null)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_scope text := coalesce(p_area_id::text, p_division, 'country');
  v_from date;
  v_to date;
  v_stored boolean;
  v_players jsonb;
  v_teams jsonb;
begin
  if v_me is null or not account_private.app_access() then
    raise exception 'Sign in to see the Hall of Fame' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('month', 'season', 'year') or p_back is null or p_back not between 0 and 120 then
    raise exception 'Unknown period' using errcode = '22023';
  end if;
  select h.starts_on, h.ends_on into v_from, v_to from public.hall_period(p_kind, p_back) h;
  v_stored := exists (select from public.hall_periods h where h.kind = p_kind and h.starts_on = v_from);

  if v_stored then
    select jsonb_agg(jsonb_build_object('id', h.profile_id, 'name', coalesce(nullif(btrim(pr.full_name), ''), 'Player'),
        'team_name', h.team_name, 'points', h.points, 'average', h.average, 'runs', h.runs, 'wickets', h.wickets,
        'matches', h.matches, 'votes', v.votes, 'voted', v.voted) order by h.place) into v_players
    from public.hall_players h
    join public.profiles pr on pr.id = h.profile_id
    cross join lateral (select count(*)::int as votes, coalesce(bool_or(x.voter_id = v_me), false) as voted from public.hall_votes x
      where x.kind = h.kind and x.starts_on = h.starts_on and x.scope = h.scope and x.profile_id = h.profile_id) v
    where h.kind = p_kind and h.starts_on = v_from and h.scope = v_scope and account_private.discoverable(h.profile_id);
    select jsonb_agg(jsonb_build_object('id', h.team_id, 'name', t.name, 'logo_url', t.logo_url, 'matches', h.matches,
        'wins', h.wins, 'runs', h.runs, 'wickets', h.wickets) order by h.place) into v_teams
    from public.hall_teams h join public.teams t on t.id = h.team_id
    where h.kind = p_kind and h.starts_on = v_from and h.scope = v_scope;
  else
    select jsonb_agg(jsonb_build_object('id', r.profile_id, 'name', coalesce(nullif(btrim(pr.full_name), ''), 'Player'),
        'team_name', r.team_name, 'points', r.points, 'average', r.average, 'runs', r.runs, 'wickets', r.wickets,
        'matches', r.matches, 'votes', 0, 'voted', false) order by r.place) into v_players
    from public.hall_rank_players(v_from, v_to) r join public.profiles pr on pr.id = r.profile_id where r.scope = v_scope;
    select jsonb_agg(jsonb_build_object('id', r.team_id, 'name', t.name, 'logo_url', t.logo_url, 'matches', r.matches,
        'wins', r.wins, 'runs', r.runs, 'wickets', r.wickets) order by r.place) into v_teams
    from public.hall_rank_teams(v_from, v_to) r join public.teams t on t.id = r.team_id where r.scope = v_scope;
  end if;

  return jsonb_build_object('starts_on', v_from, 'ends_on', v_to - 1, 'vote_until', v_to + 6,
    'status', case when not v_stored then 'running' when public.hall_today() < v_to + 7 then 'voting' else 'final' end,
    'has_older', p_back < 120 and exists (select from public.matches m where m.status = 'completed' and m.tournament_id is not null
      and m.completed_at < v_from::timestamp at time zone 'Asia/Dhaka'),
    'players', coalesce(v_players, '[]'), 'teams', coalesce(v_teams, '[]'));
end;
$$;

-- Votes for a nominee, or takes the vote back. Sending the same choice twice changes nothing.
create function public.vote_hall_player(p_kind text, p_starts_on date, p_profile uuid, p_vote boolean,
  p_division text default null, p_area_id int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := (select auth.uid());
  v_scope text := coalesce(p_area_id::text, p_division, 'country');
begin
  if v_me is null or not account_private.app_access() then
    raise exception 'Sign in to vote' using errcode = '42501';
  end if;
  if p_profile = v_me then
    raise exception 'You cannot vote for yourself' using errcode = '22023';
  end if;
  -- Only the latest finished period can be open, and its nominees must be stored.
  if not exists (select from public.hall_period(p_kind, 1) h where h.starts_on = p_starts_on and public.hall_today() < h.ends_on + 7)
    or not exists (select from public.hall_players h where h.kind = p_kind and h.starts_on = p_starts_on and h.scope = v_scope
      and h.profile_id = p_profile) then
    raise exception 'Voting is closed, or this player is not a nominee' using errcode = '22023';
  end if;
  if p_vote then
    insert into public.hall_votes (kind, starts_on, scope, profile_id, voter_id)
      values (p_kind, p_starts_on, v_scope, p_profile, v_me) on conflict do nothing;
  else
    delete from public.hall_votes where kind = p_kind and starts_on = p_starts_on and scope = v_scope
      and profile_id = p_profile and voter_id = v_me;
  end if;
end;
$$;

revoke all on function public.hall_today(), public.hall_period(text, int), public.hall_rank_players(date, date),
  public.hall_rank_teams(date, date), public.store_hall_of_fame(), public.hall_of_fame(text, int, text, int),
  public.vote_hall_player(text, date, uuid, boolean, text, int) from public, anon, authenticated;
grant execute on function public.hall_of_fame(text, int, text, int),
  public.vote_hall_player(text, date, uuid, boolean, text, int) to authenticated;

select public.store_hall_of_fame();
-- Hourly, so a run that was missed is caught up; a period is stored within the hour after it ends.
select cron.schedule('store-hall-of-fame', '5 * * * *', 'select public.store_hall_of_fame()');
