-- A batter who was at the crease has batted, even when they were replaced before facing or watching a ball. The app
-- counts them so; these count only players named in a delivery. Now the two players of a batter's `replace` event count
-- as well. Nothing else in the three definitions changes.

create or replace view public.player_match_figures with (security_invoker = true) as
with deliveries as (
  select e.*
  from public.ball_events e
  join public.matches m on m.id = e.match_id
  where m.status = 'completed' and e.voided_at is null and e.kind = 'delivery'
),
batting as (
  select match_id, striker_key as key,
    sum(case when delivery_kind in ('runs', 'no-ball', 'wicket') then runs else 0 end) as runs,
    count(*) filter (where delivery_kind <> 'wide') as balls_faced,
    count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 4) as fours,
    count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 6) as sixes
  from deliveries
  group by match_id, striker_key
),
at_crease as (
  select match_id, striker_key as key from deliveries
  union
  select match_id, non_striker_key from deliveries
  union
  select e.match_id, k.key from public.ball_events e
  join public.matches m on m.id = e.match_id and m.status = 'completed'
  cross join lateral (values (e.out_key), (e.next_batter_key)) k(key)
  where e.kind = 'replace' and e.bowler_key is null and e.voided_at is null and k.key is not null
),
dismissals as (
  select match_id, out_key as key, count(*) as outs
  from deliveries
  where delivery_kind = 'wicket' and out_key is not null
  group by match_id, out_key
),
bowling as (
  select match_id, bowler_key as key,
    count(*) filter (where is_legal) as balls_bowled,
    sum(case when delivery_kind in ('bye', 'leg-bye') then 0 else total_runs end) as runs_conceded,
    count(*) filter (where delivery_kind = 'wicket' and dismissal <> 'Run out') as wickets
  from deliveries
  group by match_id, bowler_key
)
select
  coalesce(p.profile_id, p.anonymous_player_id) as profile_id,
  p.match_id,
  p.key,
  m.completed_at,
  exists (select 1 from at_crease c where c.match_id = p.match_id and c.key = p.key) as batted,
  coalesce(b.runs, 0)::integer as runs,
  coalesce(b.balls_faced, 0)::integer as balls_faced,
  coalesce(b.fours, 0)::integer as fours,
  coalesce(b.sixes, 0)::integer as sixes,
  coalesce(d.outs, 0) = 0 as not_out,
  coalesce(w.balls_bowled, 0)::integer as balls_bowled,
  coalesce(w.runs_conceded, 0)::integer as runs_conceded,
  coalesce(w.wickets, 0)::integer as wickets
from public.match_players p
join public.matches m on m.id = p.match_id and m.status = 'completed'
left join batting b on b.match_id = p.match_id and b.key = p.key
left join dismissals d on d.match_id = p.match_id and d.key = p.key
left join bowling w on w.match_id = p.match_id and w.key = p.key
where coalesce(p.profile_id, p.anonymous_player_id) is not null and (p.in_playing_xi or p.came_on)
  and m.match_days is null;

create or replace function public.tournament_player_stats(p_tournament uuid default null, p_since timestamptz default null)
returns table (
  profile_id uuid, name text, team_name text, team_short text, matches int, innings int, runs int, balls_faced int,
  fours int, sixes int, outs int, highest int, highest_not_out boolean, highest_balls int, highest_overs int,
  balls_bowled int, runs_conceded int, wickets int, dots int, best_wickets int, best_runs int, best_overs int
)
language sql stable set search_path to '' as $function$
  with ms as (
    select m.id, m.team_a_name, m.team_a_short, m.team_b_name, m.team_b_short, m.completed_at, m.overs_limit,
      f.home_team_id, f.away_team_id
    from public.matches m
    join public.tournament_fixtures f on f.match_id = m.id and f.tournament_id = m.tournament_id and f.status = 'scheduled'
    join public.tournaments t on t.id = m.tournament_id
    where m.status = 'completed'
      and m.tournament_id is not null
      and (case when p_tournament is null then t.deleted_at is null else m.tournament_id = p_tournament end)
      and (p_since is null or m.completed_at >= p_since)
  ), d as (
    select e.match_id, e.striker_key, e.non_striker_key, e.bowler_key, e.delivery_kind, e.runs, e.total_runs,
      e.is_legal, e.dismissal, e.out_key
    from public.ball_events e join ms on ms.id = e.match_id
    where e.voided_at is null and e.kind = 'delivery'
  ), bat as (
    select match_id, striker_key as key,
      sum(case when delivery_kind in ('runs', 'no-ball', 'wicket') then runs else 0 end)::int as runs,
      count(*) filter (where delivery_kind <> 'wide')::int as balls,
      count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 4)::int as fours,
      count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 6)::int as sixes
    from d group by match_id, striker_key
  ), crease as (
    select match_id, striker_key as key from d union select match_id, non_striker_key from d
    union select e.match_id, k.key from public.ball_events e join ms on ms.id = e.match_id
      cross join lateral (values (e.out_key), (e.next_batter_key)) k(key)
      where e.kind = 'replace' and e.bowler_key is null and e.voided_at is null and k.key is not null
  ), dismissed as (
    select match_id, out_key as key, count(*)::int as n
    from d where delivery_kind = 'wicket' and out_key is not null group by match_id, out_key
  ), bowl as (
    select match_id, bowler_key as key,
      count(*) filter (where is_legal)::int as balls,
      sum(case when delivery_kind in ('bye', 'leg-bye') then 0 else total_runs end)::int as runs,
      count(*) filter (where delivery_kind = 'wicket' and dismissal is distinct from 'Run out')::int as wickets,
      count(*) filter (where is_legal and coalesce(total_runs, 0) = 0)::int as dots
    from d group by match_id, bowler_key
  ), per_match as (
    select coalesce(p.profile_id, p.anonymous_player_id) as profile_id,
      p.anonymous_player_id is not null as deleted,
      ms.completed_at, ms.overs_limit,
      case p.side when 'a' then ms.team_a_name else ms.team_b_name end as team_name,
      case p.side when 'a' then ms.team_a_short else ms.team_b_short end as team_short,
      exists (select 1 from crease c where c.match_id = p.match_id and c.key = p.key) as batted,
      coalesce(b.runs, 0) as runs, coalesce(b.balls, 0) as balls, coalesce(b.fours, 0) as fours, coalesce(b.sixes, 0) as sixes,
      coalesce(o.n, 0) = 0 as not_out,
      coalesce(w.balls, 0) as balls_bowled, coalesce(w.runs, 0) as runs_conceded, coalesce(w.wickets, 0) as wickets,
      coalesce(w.dots, 0) as dots
    from public.match_players p
    join ms on ms.id = p.match_id
    left join bat b on b.match_id = p.match_id and b.key = p.key
    left join dismissed o on o.match_id = p.match_id and o.key = p.key
    left join bowl w on w.match_id = p.match_id and w.key = p.key
    where coalesce(p.profile_id, p.anonymous_player_id) is not null and (p.in_playing_xi or p.came_on)
      and (p_tournament is not null
        or public.team_category(case p.side when 'a' then ms.home_team_id else ms.away_team_id end) = 'regular')
  )
  select pm.profile_id,
    case when bool_or(pm.deleted) then 'Deleted Player' else coalesce(nullif(btrim(pr.full_name), ''), 'Player') end,
    (array_agg(pm.team_name order by pm.completed_at desc))[1],
    (array_agg(pm.team_short order by pm.completed_at desc))[1],
    count(*)::int,
    count(*) filter (where pm.batted)::int,
    sum(pm.runs)::int, sum(pm.balls)::int, sum(pm.fours)::int, sum(pm.sixes)::int,
    count(*) filter (where pm.batted and not pm.not_out)::int,
    max(pm.runs) filter (where pm.batted),
    (array_agg(pm.not_out order by pm.runs desc, pm.balls, pm.not_out desc) filter (where pm.batted))[1],
    (array_agg(pm.balls order by pm.runs desc, pm.balls, pm.not_out desc) filter (where pm.batted))[1],
    (array_agg(pm.overs_limit order by pm.runs desc, pm.balls, pm.not_out desc) filter (where pm.batted))[1],
    sum(pm.balls_bowled)::int, sum(pm.runs_conceded)::int, sum(pm.wickets)::int, sum(pm.dots)::int,
    (array_agg(pm.wickets order by pm.wickets desc, pm.runs_conceded) filter (where pm.balls_bowled > 0))[1],
    (array_agg(pm.runs_conceded order by pm.wickets desc, pm.runs_conceded) filter (where pm.balls_bowled > 0))[1],
    (array_agg(pm.overs_limit order by pm.wickets desc, pm.runs_conceded) filter (where pm.balls_bowled > 0))[1]
  from per_match pm
  left join public.profiles pr on pr.id = pm.profile_id
  group by pm.profile_id, pr.full_name;
$function$;

-- Feeds `leaderboard_players`.
create or replace function public.refresh_match_player_stats(p_match uuid) returns void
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
    union select k.key from public.ball_events e cross join lateral (values (e.out_key), (e.next_batter_key)) k(key)
      where e.match_id = p_match and e.kind = 'replace' and e.bowler_key is null and e.voided_at is null and k.key is not null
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
