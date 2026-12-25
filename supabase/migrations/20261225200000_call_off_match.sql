-- The scorer can call off a match that will not be played any further, before or after its first ball, and say how it
-- ends: `awarded` gives one side the win, `abandoned` has no winner.
--
-- * It is saved with `save_match_result` and taken back with `reopen_match`, like any result, so the same scorers may do
--   it and points, brackets, histories and leaderboards follow without more changes. No ball is written.
-- * In the standings an award is a win and a loss, and an abandoned match gives both teams what a tie gives.
--   Points stay as they are live: win 2, tie or abandoned 1, loss 0 (20261119161846 in these files still says 3 and -3).
--   A called-off match leaves the net run rate alone, as its innings were not played out.
-- * This is not `forfeited`, which the system sets on a match nobody scored for 5 hours and which stays final.

alter table public.matches
  drop constraint matches_result_type_check,
  add constraint matches_result_type_check check (
    result_type in ('runs', 'wickets', 'tie', 'awarded', 'abandoned') or (result_type in ('innings', 'draw') and match_days is not null)),
  drop constraint matches_winner_matches_result,
  add constraint matches_winner_matches_result check (
    coalesce(result_type in ('runs', 'wickets', 'innings', 'awarded'), false) = (winner_side is not null));

create or replace view public.tournament_standings with (security_invoker = true) as
with results as (
  select f.tournament_id, f.round, f.home_team_id as team_id,
    m.team_a_runs as runs_for,
    case when coalesce(m.team_a_wickets, 0) >= t.players_per_side - 1 then m.overs_limit * 6 else m.team_a_balls end as balls_for,
    m.team_b_runs as runs_against,
    case when coalesce(m.team_b_wickets, 0) >= t.players_per_side - 1 then m.overs_limit * 6 else m.team_b_balls end as balls_against,
    case when m.result_type in ('tie', 'abandoned') then 'tied' when m.winner_side = 'a' then 'won' else 'lost' end as outcome,
    m.result_type not in ('awarded', 'abandoned') as played_out
  from public.tournament_fixtures f
  join public.matches m on m.id = f.match_id
  join public.tournaments t on t.id = f.tournament_id
  where f.stage = 'League' and f.status = 'scheduled' and m.status = 'completed' and f.home_team_id is not null
  union all
  select f.tournament_id, f.round, f.away_team_id,
    m.team_b_runs,
    case when coalesce(m.team_b_wickets, 0) >= t.players_per_side - 1 then m.overs_limit * 6 else m.team_b_balls end,
    m.team_a_runs,
    case when coalesce(m.team_a_wickets, 0) >= t.players_per_side - 1 then m.overs_limit * 6 else m.team_a_balls end,
    case when m.result_type in ('tie', 'abandoned') then 'tied' when m.winner_side = 'b' then 'won' else 'lost' end,
    m.result_type not in ('awarded', 'abandoned')
  from public.tournament_fixtures f
  join public.matches m on m.id = f.match_id
  join public.tournaments t on t.id = f.tournament_id
  where f.stage = 'League' and f.status = 'scheduled' and m.status = 'completed' and f.away_team_id is not null
), members as (
  select tournament_id, team_id, 0 as round from public.tournament_teams
  union all
  select rt.tournament_id, rt.team_id, rt.round::int from public.tournament_round_teams rt
  join public.tournament_rounds r on r.tournament_id = rt.tournament_id and r.round = rt.round and r.kind = 'groups'
), totals as (
  select mb.tournament_id, mb.team_id, mb.round,
    count(r.outcome)::int as played,
    count(*) filter (where r.outcome = 'won')::int as won,
    count(*) filter (where r.outcome = 'lost')::int as lost,
    count(*) filter (where r.outcome = 'tied')::int as tied,
    coalesce(sum(r.runs_for) filter (where r.played_out), 0)::int as runs_for,
    coalesce(sum(r.balls_for) filter (where r.played_out), 0)::int as balls_for,
    coalesce(sum(r.runs_against) filter (where r.played_out), 0)::int as runs_against,
    coalesce(sum(r.balls_against) filter (where r.played_out), 0)::int as balls_against
  from members mb
  left join results r on r.tournament_id = mb.tournament_id and r.team_id = mb.team_id and r.round = mb.round
  group by mb.tournament_id, mb.team_id, mb.round
)
select s.tournament_id, s.team_id, tm.name, tm.short_name, tm.tone,
  s.played, s.won, s.lost, s.tied, (s.won * 2 + s.tied) as points,
  s.runs_for, s.balls_for, s.runs_against, s.balls_against,
  case when s.balls_for > 0 and s.balls_against > 0
    then round(s.runs_for * 6.0 / s.balls_for - s.runs_against * 6.0 / s.balls_against, 3) end as nrr,
  s.round,
  tm.logo_url
from totals s
join public.teams tm on tm.id = s.team_id;

-- Visitors see who was given the win; the ball log alone cannot say it.
create or replace function public.public_scorecard(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with m as (
    select m.*, t.name as t_name from public.matches m left join public.tournaments t on t.id = m.tournament_id
    where m.id = p_match and m.status in ('completed', 'forfeited') and t.deleted_at is null
  ), players as (
    select p.*, 'p' || row_number() over (order by p.side, p.sort_order, p.key) as pub
    from public.match_players p join m on m.id = p.match_id
  ), events as (
    select e.*, row_number() over (order by e.seq) as n
    from public.ball_events e join m on m.id = e.match_id where e.voided_at is null
  )
  select jsonb_build_object(
    'tournament_name', m.t_name,
    'match', jsonb_build_object(
      'id', m.id, 'tournament_id', null, 'fixture_ref', case when m.tournament_id is null then 'friendly-' end, 'created_by', null, 'title', m.t_name,
      'team_a_name', m.team_a_name, 'team_a_short', m.team_a_short, 'team_a_tone', m.team_a_tone,
      'team_a_image_url', case when m.tournament_id is not null then m.team_a_image_url end,
      'team_b_name', m.team_b_name, 'team_b_short', m.team_b_short, 'team_b_tone', m.team_b_tone,
      'team_b_image_url', case when m.tournament_id is not null then m.team_b_image_url end,
      'overs_limit', m.overs_limit, 'overs_per_bowler', m.overs_per_bowler, 'min_overs_per_bowler', m.min_overs_per_bowler,
      'short_pitch', m.short_pitch, 'match_days', m.match_days, 'status', m.status, 'toss_winner_side', m.toss_winner_side,
      'toss_decision', m.toss_decision, 'record_shots', false, 'started_at', m.started_at, 'completed_at', m.completed_at,
      'result_type', m.result_type, 'winner_side', m.winner_side),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('match_id', p.match_id, 'key', p.pub, 'side', p.side, 'name', p.name,
      'role', p.role, 'in_playing_xi', p.in_playing_xi, 'sort_order', p.sort_order, 'profile_id', null) order by p.side, p.sort_order), '[]')
      from players p),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('id', 'e' || e.n, 'match_id', e.match_id, 'seq', e.n, 'innings', e.innings,
      'kind', e.kind, 'striker_key', s.pub, 'non_striker_key', ns.pub, 'bowler_key', b.pub, 'delivery_kind', e.delivery_kind,
      'runs', e.runs, 'total_runs', e.total_runs, 'is_legal', e.is_legal, 'dismissal', e.dismissal, 'out_key', o.pub,
      'next_batter_key', nb.pub, 'fielder_key', f.pub, 'angle', null, 'voided_at', null) order by e.n), '[]')
      from events e
        left join players s on s.key = e.striker_key left join players ns on ns.key = e.non_striker_key
        left join players b on b.key = e.bowler_key left join players o on o.key = e.out_key
        left join players nb on nb.key = e.next_batter_key left join players f on f.key = e.fielder_key))
  from m;
$$;
