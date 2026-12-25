-- Replacing a player during a match, for an injury or because the captain changes the bowler mid-over.
--
-- * New event `replace`. `out_key` leaves; the player who comes on is `next_batter_key` for a batter at the crease and
--   `bowler_key` for the bowler. No wicket falls. A batter with neither key means nobody was left to come in, which
--   ends the innings. A bowler from the playing side taking over mid-over is an ordinary `bowler` event.
-- * `match_players.in_playing_xi` stays the starting side, which the log is replayed from. `came_on` marks a bench
--   player who came on, so career, tournament and leaderboard figures count them too. Undo clears it.
-- * A tournament match now also stores the available rest of each squad as its bench. A trigger, so
--   start_tournament_fixture (which is newer in the live database than in these files) is left as it is.
-- * The stream overlay follows a replacement before the next ball.

alter table public.ball_events drop constraint ball_events_kind_check;
alter table public.ball_events add constraint ball_events_kind_check
  check (kind in ('innings_start', 'delivery', 'bowler', 'swap_ends', 'declare', 'stumps', 'replace'));
alter table public.ball_events drop constraint ball_events_shape;
alter table public.ball_events add constraint ball_events_shape check (
  (kind = 'innings_start' and striker_key is not null and non_striker_key is not null
    and bowler_key is not null and delivery_kind is null)
  or (kind = 'delivery' and delivery_kind is not null and striker_key is not null
    and non_striker_key is not null and bowler_key is not null
    and runs is not null and total_runs is not null and is_legal is not null)
  or (kind = 'bowler' and bowler_key is not null and delivery_kind is null)
  or (kind in ('swap_ends', 'declare', 'stumps') and delivery_kind is null)
  or (kind = 'replace' and delivery_kind is null and out_key is not null
    and (next_batter_key is null or bowler_key is null)
    and out_key is distinct from coalesce(next_batter_key, bowler_key))
);

alter table public.match_players add column came_on boolean not null default false;

create function public.sync_player_came_on() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare v_key text := coalesce(new.next_batter_key, new.bowler_key);
begin
  update public.match_players p set came_on = x.on_now
  from (select exists (select 1 from public.ball_events e where e.match_id = new.match_id and e.kind = 'replace'
    and e.voided_at is null and coalesce(e.next_batter_key, e.bowler_key) = v_key) as on_now) x
  where p.match_id = new.match_id and p.key = v_key and not p.in_playing_xi and p.came_on is distinct from x.on_now;
  return null;
end;
$$;
revoke execute on function public.sync_player_came_on() from public, anon, authenticated;

create trigger ball_events_came_on after insert or update of voided_at on public.ball_events
  for each row when (new.kind = 'replace') execute function public.sync_player_came_on();

create function public.add_tournament_match_bench() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.match_players (match_id, key, side, name, profile_id, in_playing_xi, sort_order)
  select new.match_id, p.id::text, x.side, coalesce(nullif(p.full_name, ''), 'Player'), p.id, false,
    (coalesce((select max(o.sort_order) from public.match_players o where o.match_id = new.match_id and o.side = x.side), -1)
      + row_number() over (partition by x.side order by p.full_name, p.id))::smallint
  from (values ('a', new.home_team_id), ('b', new.away_team_id)) x(side, team_id)
  join public.tournament_squads s on s.tournament_id = new.tournament_id and s.team_id = x.team_id
  join public.team_members m on m.team_id = x.team_id and m.profile_id = s.profile_id and m.availability = 'available'
  join public.profiles p on p.id = s.profile_id
  where exists (select 1 from public.match_players o where o.match_id = new.match_id)
  on conflict (match_id, key) do nothing;
  return null;
end;
$$;
revoke execute on function public.add_tournament_match_bench() from public, anon, authenticated;

create trigger tournament_fixtures_add_bench after update of match_id on public.tournament_fixtures
  for each row when (old.match_id is null and new.match_id is not null) execute function public.add_tournament_match_bench();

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

create or replace function public.leaderboard_players(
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
    join public.match_players p on p.match_id = ms.id and (p.in_playing_xi or p.came_on)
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

create or replace function public.get_public_overlay_snapshot(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_stream public.tournament_streams;
  v_t public.tournaments;
  m public.matches;
  v_graphic text;
  v_innings smallint;
  v_first text;
  v_bat text;
  v_runs int; v_wkts int; v_balls int; v_target int;
  d public.ball_events;
  v_from bigint;
  v_s text; v_n text; v_b text; v_x text;
  e record;
  v_over jsonb;
  v_over_no int;
  v_match jsonb;
  v_data jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{48}$' then return null; end if;
  select s.* into v_stream from public.tournament_stream_tokens k
    join public.tournament_streams s using (tournament_id) where k.overlay_token = p_token;
  if not found then return null; end if;
  select * into v_t from public.tournaments where id = v_stream.tournament_id and deleted_at is null;
  if not found then return null; end if;
  v_graphic := v_stream.overlay_state ->> 'active_graphic';
  select * into m from public.matches where id = v_stream.active_match_id and tournament_id = v_t.id;

  if m.id is not null then
    select coalesce(max(innings), 1) into v_innings from public.ball_events where match_id = m.id and voided_at is null;
    v_first := case when m.toss_decision = 'bowl' then (case m.toss_winner_side when 'a' then 'b' else 'a' end)
      else coalesce(m.toss_winner_side, 'a') end;
    v_bat := case when v_innings = 1 then v_first when v_first = 'a' then 'b' else 'a' end;
    select coalesce(sum(total_runs), 0), count(*) filter (where delivery_kind = 'wicket'), count(*) filter (where is_legal)
      into v_runs, v_wkts, v_balls
      from public.ball_events where match_id = m.id and innings = v_innings and voided_at is null and kind = 'delivery';
    if v_innings = 2 then
      select coalesce(sum(total_runs), 0) + 1 into v_target
        from public.ball_events where match_id = m.id and innings = 1 and voided_at is null and kind = 'delivery';
    end if;

    -- Who is at the crease now: the last delivery's batters after its strike changes, or the innings opening.
    select * into d from public.ball_events
      where match_id = m.id and innings = v_innings and voided_at is null and kind = 'delivery' order by seq desc limit 1;
    if d.id is not null then
      v_s := d.striker_key; v_n := d.non_striker_key; v_b := d.bowler_key; v_from := d.seq;
      if d.runs % 2 = 1 then v_x := v_s; v_s := v_n; v_n := v_x; end if;
      if d.delivery_kind = 'wicket' and d.next_batter_key is not null then
        if v_s = d.out_key then v_s := d.next_batter_key; elsif v_n = d.out_key then v_n := d.next_batter_key; end if;
      end if;
      if d.is_legal and v_balls % 6 = 0 then v_x := v_s; v_s := v_n; v_n := v_x; end if;
    else
      select striker_key, non_striker_key, bowler_key, seq into v_s, v_n, v_b, v_from from public.ball_events
        where match_id = m.id and innings = v_innings and voided_at is null and kind = 'innings_start'
        order by seq desc limit 1;
    end if;
    for e in select kind, bowler_key, out_key, next_batter_key from public.ball_events
      where match_id = m.id and innings = v_innings and voided_at is null and kind in ('bowler', 'swap_ends', 'replace')
        and seq > coalesce(v_from, 0) order by seq loop
      if e.bowler_key is not null then v_b := e.bowler_key;
      elsif e.kind = 'replace' then
        if v_s = e.out_key then v_s := coalesce(e.next_batter_key, v_s); elsif v_n = e.out_key then v_n := coalesce(e.next_batter_key, v_n); end if;
      else v_x := v_s; v_s := v_n; v_n := v_x; end if;
    end loop;

    v_match := jsonb_build_object(
      'id', m.id, 'status', m.status, 'overs_limit', m.overs_limit, 'innings', v_innings,
      'result_summary', m.result_summary,
      'batting', public.overlay_team(m, v_bat) - 'players',
      'bowling', public.overlay_team(m, case v_bat when 'a' then 'b' else 'a' end) - 'players',
      'score', jsonb_build_object('runs', v_runs, 'wickets', v_wkts, 'balls', v_balls,
        'overs', (v_balls / 6) || '.' || (v_balls % 6), 'target', v_target,
        'runs_needed', case when v_target is not null then greatest(v_target - v_runs, 0) end,
        'balls_left', case when v_target is not null then greatest(m.overs_limit * 6 - v_balls, 0) end,
        'required_run_rate', case when v_target is not null and m.overs_limit * 6 > v_balls
          then round(greatest(v_target - v_runs, 0) * 6.0 / (m.overs_limit * 6 - v_balls), 2) end),
      'striker', public.overlay_batter(m.id, v_innings, v_s),
      'non_striker', public.overlay_batter(m.id, v_innings, v_n),
      'bowler', public.overlay_bowler(m.id, v_innings, v_b),
      'this_over', public.overlay_over(m.id, v_innings, v_balls / 6),
      'last_ball', (select jsonb_build_object('id', id, 'kind', delivery_kind, 'runs', runs, 'innings', innings)
        from public.ball_events where match_id = m.id and voided_at is null and kind = 'delivery'
        order by seq desc limit 1)
    );
  end if;

  if v_graphic = 'Lineup' and m.id is not null then
    v_data := jsonb_build_object('team_a', public.overlay_team(m, 'a'), 'team_b', public.overlay_team(m, 'b'));
  elsif v_graphic = 'Player card' and m.id is not null then
    v_data := v_match -> 'striker';
  elsif v_graphic = 'Over summary' and m.id is not null then
    -- The over in progress, or the one just finished when the new over has no ball yet.
    v_over_no := v_balls / 6;
    v_over := public.overlay_over(m.id, v_innings, v_over_no);
    if jsonb_array_length(v_over) = 0 and v_over_no > 0 then
      v_over_no := v_over_no - 1;
      v_over := public.overlay_over(m.id, v_innings, v_over_no);
    end if;
    v_data := jsonb_build_object('over', v_over_no + 1, 'balls', v_over,
      'runs', (select coalesce(sum((b ->> 'total')::int), 0) from jsonb_array_elements(v_over) b));
  elsif v_graphic = 'Points table' then
    -- shortcut: the latest round's rows, every group mixed and cut to 8; split by group if a graphic needs it.
    select coalesce(jsonb_agg(jsonb_build_object('pos', pos, 'team', name, 'short', short_name, 'played', played,
      'won', won, 'lost', lost, 'nrr', nrr, 'points', points) order by pos), '[]'::jsonb) into v_data
    from (
      select row_number() over (order by points desc, nrr desc nulls last, name) as pos, *
      from public.tournament_standings
      where tournament_id = v_t.id
        and round = (select max(round) from public.tournament_standings where tournament_id = v_t.id)
      order by pos limit 8
    ) s;
  end if;

  return jsonb_build_object(
    'tournament', jsonb_build_object('name', v_t.name, 'city', v_t.city, 'format', v_t.match_format),
    'overlay_state', v_stream.overlay_state,
    'match', v_match,
    'graphic', case when v_data is null then null else jsonb_build_object('type', v_graphic, 'data', v_data) end
  );
end;
$$;
