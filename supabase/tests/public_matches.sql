-- Verification for what a visitor without an account can read. Run as an administrator; everything rolls back.
begin;
insert into public.teams (id, name, short_name) values
  ('fcb00000-0000-4000-8000-000000000001', 'PM Alpha', 'PMA'), ('fcb00000-0000-4000-8000-000000000002', 'PM Bravo', 'PMB');
insert into public.tournaments (id, name, city, venue, start_date, end_date, match_format, competition, teams_planned,
  ball, side_format, players_per_side, min_squad, max_squad, schedule_published_at, deleted_at)
select ('fcc00000-0000-4000-8000-00000000000' || n)::uuid, 'PM Cup ' || n, 'Chattogram', 'Ground', current_date, current_date + 5,
  'T20', 'league', 4, 'Tennis', 'gully_6', 6, 6, 8, case when n <> 2 then now() end, case when n = 3 then now() end
from generate_series(1, 3) n;
-- Cup 1 is open, cup 2 has no published schedule, cup 3 is deleted.
insert into public.tournament_fixtures (tournament_id, number, stage, round, home_team_id, away_team_id, match_date, start_min, status)
select ('fcc00000-0000-4000-8000-00000000000' || v.t)::uuid, v.n, 'League', 0, 'fcb00000-0000-4000-8000-000000000001',
  'fcb00000-0000-4000-8000-000000000002', current_date + v.d, 540, 'scheduled'
from (values (1, 1, 2), (1, 2, -3), (2, 1, 2), (3, 1, 2)) v (t, n, d);

-- 1: friendly being played. 2: friendly left unfinished days ago. 3: finished friendly. 4: live in the deleted cup. 5: live in cup 1.
insert into public.matches (id, tournament_id, fixture_ref, title, team_a_name, team_a_short, team_a_tone, team_a_image_url,
  team_b_name, team_b_short, team_b_tone, overs_limit, status, started_at, scoring_activity_at)
select ('fcd00000-0000-4000-8000-00000000000' || v.n)::uuid, v.t::uuid, 'pm-' || v.n, 'Secret title', 'PM Alpha', 'PMA', 'blue',
  'https://example.invalid/a.png', 'PM Bravo', 'PMB', 'yellow', 5, 'live', v.at, v.at
from (values (1, null, now()), (2, null, now() - interval '4 days'), (3, null, now()),
  (4, 'fcc00000-0000-4000-8000-000000000003', now()), (5, 'fcc00000-0000-4000-8000-000000000001', now())) v (n, t, at);
-- Adding a live match stamps it as active now, so the unfinished one is aged afterwards.
update public.matches set scoring_activity_at = now() - interval '4 days' where id = 'fcd00000-0000-4000-8000-000000000002';
insert into public.match_players (match_id, key, side, name, in_playing_xi, sort_order)
select 'fcd00000-0000-4000-8000-000000000001', v.k, v.s, 'Private Player', true, 0
from (values ('a1', 'a'), ('a2', 'a'), ('b1', 'b'), ('b2', 'b')) v (k, s);
-- Bravo bats first: 4, a wide, a wicket, and a voided 6. Alpha has opened and not faced a ball.
insert into public.ball_events (id, match_id, innings, kind, striker_key, non_striker_key, bowler_key, delivery_kind, runs,
  total_runs, is_legal, dismissal, out_key, voided_at)
select gen_random_uuid(), 'fcd00000-0000-4000-8000-000000000001', v.i, v.k, v.s, v.ns, v.b, v.dk, v.r, v.tot, v.legal, v.dis, v.o, v.void
from (values
  (1, 1, 'innings_start', 'b1', 'b2', 'a1', null, 0, 0, false, null, null, null::timestamptz),
  (2, 1, 'delivery', 'b1', 'b2', 'a1', 'runs', 4, 4, true, null, null, null),
  (3, 1, 'delivery', 'b1', 'b2', 'a1', 'wide', 0, 1, false, null, null, null),
  (4, 1, 'delivery', 'b1', 'b2', 'a1', 'wicket', 0, 0, true, 'Bowled', 'b1', null),
  (5, 1, 'delivery', 'b2', 'b1', 'a1', 'runs', 6, 6, true, null, null, now()),
  (6, 2, 'innings_start', 'a1', 'a2', 'b1', null, 0, 0, false, null, null, null)
) v (n, i, k, s, ns, b, dk, r, tot, legal, dis, o, void) order by v.n;
update public.matches set status = 'completed', completed_at = now(), winner_side = 'a', result_type = 'runs', result_margin = 9,
  team_a_runs = 10, team_a_wickets = 1, team_a_balls = 30, team_b_runs = 1, team_b_wickets = 0, team_b_balls = 30,
  result_summary = 'PM Alpha won by 9 runs' where id = 'fcd00000-0000-4000-8000-000000000003';

-- 6: a finished friendly, one player's key being an account id.
insert into public.matches (id, fixture_ref, title, team_a_name, team_a_short, team_a_tone, team_a_image_url, team_b_name, team_b_short,
  team_b_tone, overs_limit, status) values ('fcd00000-0000-4000-8000-000000000006', 'friendly-secret', 'Secret title', 'PM Alpha', 'PMA', 'blue',
  'https://example.invalid/a.png', 'PM Bravo', 'PMB', 'yellow', 5, 'live');
insert into public.match_players (match_id, key, side, name, in_playing_xi, sort_order)
select 'fcd00000-0000-4000-8000-000000000006', v.k, v.s, v.n, true, v.o
from (values ('acc0a1d0-0000-4000-8000-000000000001', 'a', 'Rafi', 0), ('a2', 'a', 'Nabil', 1), ('b1', 'b', 'Imran', 0)) v (k, s, n, o);
insert into public.ball_events (id, match_id, innings, kind, striker_key, non_striker_key, bowler_key, delivery_kind, runs,
  total_runs, is_legal, dismissal, out_key, angle, voided_at)
select gen_random_uuid(), 'fcd00000-0000-4000-8000-000000000006', 1, v.k, 'acc0a1d0-0000-4000-8000-000000000001', 'a2', 'b1', v.dk, v.r, v.r, v.legal,
  v.dis, v.o, v.ang, v.void
from (values (1, 'innings_start', null, null, null, null, null, null::float, null::timestamptz), (2, 'delivery', 'runs', 4, true, null, null, 77.5, null),
  (3, 'delivery', 'runs', 6, true, null, null, null, now()),
  (4, 'delivery', 'wicket', 0, true, 'Bowled', 'acc0a1d0-0000-4000-8000-000000000001', null, null)) v (n, k, dk, r, legal, dis, o, ang, void) order by v.n;
update public.matches set status = 'completed', completed_at = now() - interval '1 year', result_type = 'tie' where id = 'fcd00000-0000-4000-8000-000000000006';

set local role anon;
do $$
declare v record; v_card jsonb; v_n int; v_table text;
begin
  -- Whether by missing grants or by row rules, a visitor gets nothing straight from a table.
  foreach v_table in array array['matches', 'match_players', 'ball_events', 'tournaments', 'tournament_fixtures', 'teams',
    'team_members', 'profiles', 'profile_private'] loop
    v_n := 0;
    begin
      execute format('select count(*) from (select 1 from public.%I limit 1) x', v_table) into v_n;
    exception when insufficient_privilege then null; end;
    if v_n > 0 then raise exception 'FAIL: visitors can read rows of %', v_table; end if;
  end loop;

  select * into v from public.public_matches('live') where id = 'fcd00000-0000-4000-8000-000000000001';
  if (v.team_b_runs, v.team_b_wickets, v.team_b_balls, v.team_a_runs, v.team_a_balls) is distinct from (5, 1, 2, 0, 0) then
    raise exception 'FAIL friendly score: %', v; end if;
  if v.tournament_name is not null or v.team_a_image_url is not null or v::text ~ 'Secret|Private' then
    raise exception 'FAIL: a friendly shows private details: %', v; end if;
  select count(*) into v_n from public.public_matches('live') where id::text like 'fcd00000-%';
  if v_n <> 2 then raise exception 'FAIL: % live, expected the friendly and the cup 1 match', v_n; end if;
  if not exists (select 1 from public.public_matches('live') where tournament_name = 'PM Cup 1' and team_a_image_url is not null) then
    raise exception 'FAIL: tournament match without its name or picture'; end if;

  select count(*), min(tournament_name) as cup, min(scheduled_at at time zone 'Asia/Dhaka')::time as at into v
  from public.public_matches('upcoming') where tournament_name like 'PM Cup%';
  if (v.count, v.cup, v.at) is distinct from (1::bigint, 'PM Cup 1', '09:00'::time) then raise exception 'FAIL upcoming: %', v; end if;

  select * into v from public.public_matches('previous') where id = 'fcd00000-0000-4000-8000-000000000003';
  if v.id::text not like '%3' or v.result_summary <> 'PM Alpha won by 9 runs' or v.team_a_runs <> 10 then
    raise exception 'FAIL previous: %', v; end if;
  if exists (select 1 from public.public_matches('anything')) then raise exception 'FAIL: unknown list returned rows'; end if;

  v_card := public.public_scorecard('fcd00000-0000-4000-8000-000000000006');
  if v_card -> 'players' -> 0 ->> 'name' <> 'Rafi' or v_card -> 'players' -> 0 ->> 'key' <> 'p1' or jsonb_array_length(v_card -> 'events') <> 3
    or v_card -> 'events' -> 2 ->> 'out_key' <> 'p1' or v_card -> 'events' -> 2 ->> 'bowler_key' <> 'p3' then
    raise exception 'FAIL scorecard: %', v_card; end if;
  if v_card::text ~* 'secret|acc0a1d0|example.invalid|77.5' then raise exception 'FAIL: scorecard shows private details: %', v_card; end if;
  -- 1 is being played and 4 belongs to a deleted tournament.
  if public.public_scorecard('fcd00000-0000-4000-8000-000000000001') is not null
    or public.public_scorecard('fcd00000-0000-4000-8000-000000000004') is not null then raise exception 'FAIL: scorecard of a hidden match'; end if;
end $$;
rollback;
