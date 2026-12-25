-- Leaderboards by place: teams, batting and bowling, each for a local area, a division or the whole country.
--
-- * `match_player_stats` stores what each player did in each finished tournament match, so a leaderboard adds up a few
--   rows per match instead of reading every ball. A trigger writes it when a match is completed and clears it when the
--   match is reopened. It holds no identity: names, accounts and the playing XI are read live from `match_players`.
-- * A player's place is the area on their profile. A team's is its own, or its owner's when the team has none.
-- * The caller's own rank always comes back, even far below the last row returned.
-- * Which matches count is unchanged: finished tournament matches on a scheduled fixture of a tournament that is not
--   deleted, for regular teams. Friendlies never count. `tournament_player_stats` stays as it is for older app versions.

-- 1. Figures per player per match.
create table public.match_player_stats (
  match_id uuid not null,
  key text not null,
  batted boolean not null,
  runs int not null, balls_faced int not null, fours int not null, sixes int not null, not_out boolean not null,
  balls_bowled int not null, runs_conceded int not null, wickets int not null, dots int not null,
  primary key (match_id, key),
  -- Deleting an account renames the player's key.
  foreign key (match_id, key) references public.match_players (match_id, key) on update cascade on delete cascade
);
alter table public.match_player_stats enable row level security;
revoke all on public.match_player_stats from public, anon, authenticated;
grant select on public.match_player_stats to authenticated;
create policy "match_player_stats: signed-in users can read" on public.match_player_stats for select to authenticated using (true);
create policy "lifecycle: active accounts" on public.match_player_stats as restrictive for all to authenticated
  using ((select account_private.app_access()));

-- Counts one match again from its balls. The counting rules are those of `tournament_player_stats`.
create function public.refresh_match_player_stats(p_match uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.match_player_stats where match_id = p_match;
  insert into public.match_player_stats (match_id, key, batted, runs, balls_faced, fours, sixes, not_out,
    balls_bowled, runs_conceded, wickets, dots)
  with d as (
    select e.striker_key, e.non_striker_key, e.bowler_key, e.delivery_kind, e.runs, e.total_runs, e.is_legal, e.dismissal, e.out_key
    from public.ball_events e where e.match_id = p_match and e.voided_at is null and e.kind = 'delivery'
  ), bat as (
    select striker_key as key,
      sum(case when delivery_kind in ('runs', 'no-ball', 'wicket') then runs else 0 end)::int as runs,
      count(*) filter (where delivery_kind <> 'wide')::int as balls,
      count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 4)::int as fours,
      count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 6)::int as sixes
    from d group by striker_key
  ), crease as (
    select striker_key as key from d union select non_striker_key from d
  ), dismissed as (
    select distinct out_key as key from d where delivery_kind = 'wicket' and out_key is not null
  ), bowl as (
    select bowler_key as key,
      count(*) filter (where is_legal)::int as balls,
      sum(case when delivery_kind in ('bye', 'leg-bye') then 0 else total_runs end)::int as runs,
      count(*) filter (where delivery_kind = 'wicket' and dismissal is distinct from 'Run out')::int as wickets,
      count(*) filter (where is_legal and coalesce(total_runs, 0) = 0)::int as dots
    from d group by bowler_key
  )
  select p.match_id, p.key, exists (select 1 from crease c where c.key = p.key),
    coalesce(b.runs, 0), coalesce(b.balls, 0), coalesce(b.fours, 0), coalesce(b.sixes, 0),
    not exists (select 1 from dismissed o where o.key = p.key),
    coalesce(w.balls, 0), coalesce(w.runs, 0), coalesce(w.wickets, 0), coalesce(w.dots, 0)
  from public.match_players p
  left join bat b on b.key = p.key
  left join bowl w on w.key = p.key
  where p.match_id = p_match;
end;
$$;
revoke all on function public.refresh_match_player_stats(uuid) from public, anon, authenticated;

create function public.sync_match_player_stats() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'completed' then
    perform public.refresh_match_player_stats(new.id);
  else
    delete from public.match_player_stats where match_id = new.id;
  end if;
  return null;
end;
$$;
revoke all on function public.sync_match_player_stats() from public, anon, authenticated;
-- `save_match_result` and `reopen_match` both set the status, so a corrected result is counted again too.
create trigger matches_sync_player_stats after update of status on public.matches
  for each row when (new.tournament_id is not null and (new.status = 'completed' or old.status = 'completed'))
  execute function public.sync_match_player_stats();

select public.refresh_match_player_stats(id) from public.matches where status = 'completed' and tournament_id is not null;

-- 2. The player leaderboards. Returns the best `p_limit` (at most 100) for one metric, already in order,
--    and then the caller when they rank lower. No division and no area is the whole country; an area is enough by itself.
create function public.leaderboard_players(
  p_metric text, p_division text default null, p_area_id int default null, p_since timestamptz default null,
  p_min_balls int default 60, p_limit int default 100
)
returns table (
  profile_id uuid, name text, team_name text, team_short text, matches int, innings int, runs int, balls_faced int,
  fours int, sixes int, outs int, highest int, highest_not_out boolean, highest_balls int, highest_overs int,
  balls_bowled int, runs_conceded int, wickets int, dots int, best_wickets int, best_runs int, best_overs int, rank int
)
language plpgsql stable security invoker set search_path = '' set plan_cache_mode = force_custom_plan as $$
#variable_conflict use_column
declare
  v_local boolean := p_division is not null or p_area_id is not null;
  v_me uuid := (select auth.uid());
  v_limit int := least(greatest(coalesce(p_limit, 100), 1), 100);
begin
  if p_metric is null or p_metric not in ('runs', 'average', 'highest', 'wickets', 'economy', 'best-figures') then
    raise exception 'Unknown leaderboard' using errcode = '22023';
  end if;
  return query
  -- Materialized: the team category is worked out once per match, not once per player.
  with ms as materialized (
    select m.id, m.team_a_name, m.team_a_short, m.team_b_name, m.team_b_short, m.completed_at, m.overs_limit,
      public.team_category(f.home_team_id) = 'regular' as a_counts, public.team_category(f.away_team_id) = 'regular' as b_counts
    from public.matches m
    join public.tournament_fixtures f on f.match_id = m.id and f.tournament_id = m.tournament_id and f.status = 'scheduled'
    join public.tournaments t on t.id = m.tournament_id and t.deleted_at is null
    where m.status = 'completed' and m.tournament_id is not null and (p_since is null or m.completed_at >= p_since)
  ), locals as materialized (
    select pr.id from public.profiles pr join public.areas a on a.id = pr.area_id
    where v_local and (p_area_id is null or a.id = p_area_id) and (p_division is null or a.division = p_division)
  ), pm as (
    select coalesce(p.profile_id, p.anonymous_player_id) as player, p.anonymous_player_id is not null as deleted,
      case p.side when 'a' then ms.team_a_name else ms.team_b_name end as team_name,
      case p.side when 'a' then ms.team_a_short else ms.team_b_short end as team_short,
      ms.completed_at, ms.overs_limit, s.*
    from ms
    join public.match_players p on p.match_id = ms.id and p.in_playing_xi
      and case p.side when 'a' then ms.a_counts else ms.b_counts end
    join public.match_player_stats s on s.match_id = p.match_id and s.key = p.key
    where coalesce(p.profile_id, p.anonymous_player_id) is not null
      and (not v_local or p.profile_id in (select l.id from locals l))
  ), totals as (
    select pm.player as profile_id,
      bool_or(pm.deleted) as deleted,
      (array_agg(pm.team_name order by pm.completed_at desc))[1] as team_name,
      (array_agg(pm.team_short order by pm.completed_at desc))[1] as team_short,
      count(*)::int as matches,
      count(*) filter (where pm.batted)::int as innings,
      sum(pm.runs)::int as runs, sum(pm.balls_faced)::int as balls_faced, sum(pm.fours)::int as fours, sum(pm.sixes)::int as sixes,
      count(*) filter (where pm.batted and not pm.not_out)::int as outs,
      max(pm.runs) filter (where pm.batted) as highest,
      -- The highest innings is most runs, then fewest balls, then not out; all three columns read the same innings.
      (array_agg(pm.not_out order by pm.runs desc, pm.balls_faced, pm.not_out desc) filter (where pm.batted))[1] as highest_not_out,
      (array_agg(pm.balls_faced order by pm.runs desc, pm.balls_faced, pm.not_out desc) filter (where pm.batted))[1] as highest_balls,
      (array_agg(pm.overs_limit::int order by pm.runs desc, pm.balls_faced, pm.not_out desc) filter (where pm.batted))[1] as highest_overs,
      sum(pm.balls_bowled)::int as balls_bowled, sum(pm.runs_conceded)::int as runs_conceded, sum(pm.wickets)::int as wickets,
      sum(pm.dots)::int as dots,
      (array_agg(pm.wickets order by pm.wickets desc, pm.runs_conceded) filter (where pm.balls_bowled > 0))[1] as best_wickets,
      (array_agg(pm.runs_conceded order by pm.wickets desc, pm.runs_conceded) filter (where pm.balls_bowled > 0))[1] as best_runs,
      (array_agg(pm.overs_limit::int order by pm.wickets desc, pm.runs_conceded) filter (where pm.balls_bowled > 0))[1] as best_overs
    from pm group by pm.player
  ), keyed as (
    -- Who qualifies and the tie-breaks match `rankPlayers` in the app, which gives level players the same rank.
    select x.*,
      case p_metric
        when 'runs' then x.runs
        when 'average' then x.runs::numeric / nullif(x.outs, 0)
        when 'highest' then x.highest
        when 'wickets' then x.wickets
        when 'economy' then -x.runs_conceded::numeric / nullif(x.balls_bowled, 0)
        else x.best_wickets end as figure,
      case p_metric
        when 'runs' then x.balls_faced
        when 'average' then -x.runs
        when 'highest' then x.highest_balls
        when 'wickets' then x.runs_conceded
        when 'economy' then -x.balls_bowled
        else x.best_runs end as tie,
      p_metric = 'highest' and x.highest_not_out as last_tie
    from totals x
    where case p_metric
        when 'runs' then x.runs > 0
        when 'average' then x.innings >= 3 and x.outs > 0
        when 'highest' then x.highest > 0
        when 'wickets' then x.wickets > 0
        when 'economy' then x.balls_bowled >= greatest(p_min_balls, 1)
        else x.best_wickets > 0 end
  ), ranked as (
    select k.*, rank() over (order by k.figure desc, k.tie, k.last_tie desc) as rnk,
      row_number() over (order by k.figure desc, k.tie, k.last_tie desc, k.profile_id) as place
    from keyed k
  )
  -- Names are looked up last, for the rows returned only.
  select x.profile_id, case when x.deleted then 'Deleted Player' else coalesce(nullif(btrim(pr.full_name), ''), 'Player') end,
    x.team_name, x.team_short, x.matches, x.innings, x.runs, x.balls_faced, x.fours, x.sixes, x.outs, x.highest,
    x.highest_not_out, x.highest_balls, x.highest_overs, x.balls_bowled, x.runs_conceded, x.wickets, x.dots,
    x.best_wickets, x.best_runs, x.best_overs, x.rnk::int
  from ranked x left join public.profiles pr on pr.id = x.profile_id
  where x.place <= v_limit or x.profile_id = v_me
  order by x.place;
end;
$$;
revoke all on function public.leaderboard_players(text, text, int, timestamptz, int, int) from public, anon;
grant execute on function public.leaderboard_players(text, text, int, timestamptz, int, int) to authenticated;

-- 3. The team leaderboards: most wins, the best share of matches won from at least 3 matches, most runs scored, or most
--    wickets taken. Totals are the saved match totals, so runs include extras and wickets include run outs.
create function public.leaderboard_teams(
  p_metric text, p_division text default null, p_area_id int default null, p_since timestamptz default null, p_limit int default 100
)
returns table (team_id uuid, name text, short_name text, logo_url text, division text, area text, matches int, wins int, losses int,
  runs int, wickets int, rank int, mine boolean)
language plpgsql stable security invoker set search_path = '' set plan_cache_mode = force_custom_plan as $$
#variable_conflict use_column
declare
  v_local boolean := p_division is not null or p_area_id is not null;
  v_me uuid := (select auth.uid());
  v_limit int := least(greatest(coalesce(p_limit, 100), 1), 100);
begin
  if p_metric is null or p_metric not in ('wins', 'win-rate', 'total-runs', 'total-wickets') then
    raise exception 'Unknown leaderboard' using errcode = '22023';
  end if;
  return query
  with sides as (
    select x.team_id, x.side, m.winner_side, x.runs, x.wickets
    from public.matches m
    join public.tournament_fixtures f on f.match_id = m.id and f.tournament_id = m.tournament_id and f.status = 'scheduled'
    join public.tournaments t on t.id = m.tournament_id and t.deleted_at is null
    cross join lateral (values (f.home_team_id, 'a', m.team_a_runs, m.team_b_wickets),
      (f.away_team_id, 'b', m.team_b_runs, m.team_a_wickets)) x (team_id, side, runs, wickets)
    where m.status = 'completed' and m.tournament_id is not null and (p_since is null or m.completed_at >= p_since)
      and x.team_id is not null
  ), record as (
    select s.team_id, count(*)::int as matches, count(*) filter (where s.winner_side = s.side)::int as wins,
      count(*) filter (where s.winner_side <> s.side)::int as losses,
      coalesce(sum(s.runs), 0)::int as runs, coalesce(sum(s.wickets), 0)::int as wickets
    from sides s group by s.team_id
  ), placed as (
    select r.*, t.name, t.short_name, t.logo_url, a.division, a.name as area,
      case p_metric when 'wins' then r.wins when 'total-runs' then r.runs when 'total-wickets' then r.wickets
        else r.wins::numeric / r.matches end as figure,
      case p_metric when 'win-rate' then -r.wins else r.matches end as tie,
      exists (select 1 from public.team_members m where m.team_id = r.team_id and m.profile_id = v_me) as mine
    from record r
    join public.teams t on t.id = r.team_id
    left join public.team_members o on o.team_id = t.id and o.role = 'owner'
    left join public.profiles pr on pr.id = o.profile_id
    left join public.areas a on a.id = coalesce(t.area_id, pr.area_id)
    where public.team_category(t.id) = 'regular'
      and (not v_local or ((p_area_id is null or a.id = p_area_id) and (p_division is null or a.division = p_division)))
      and case p_metric when 'wins' then r.wins > 0 when 'total-runs' then r.runs > 0
        when 'total-wickets' then r.wickets > 0 else r.matches >= 3 end
  ), ranked as (
    select p.*, rank() over (order by p.figure desc, p.tie) as rnk,
      row_number() over (order by p.figure desc, p.tie, p.name, p.team_id) as place
    from placed p
  )
  -- The caller's best team comes back even when it ranks below the last row.
  select x.team_id, x.name, x.short_name, x.logo_url, x.division, x.area, x.matches, x.wins, x.losses, x.runs, x.wickets,
    x.rnk::int, x.mine
  from ranked x
  where x.place <= v_limit or x.place = (select min(y.place) from ranked y where y.mine)
  order by x.place;
end;
$$;
revoke all on function public.leaderboard_teams(text, text, int, timestamptz, int) from public, anon;
grant execute on function public.leaderboard_teams(text, text, int, timestamptz, int) to authenticated;
