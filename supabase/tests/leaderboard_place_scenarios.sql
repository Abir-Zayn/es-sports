-- Who sees whom on the leaderboards by place. Run as an administrator; everything rolls back.
--
-- One finished match, Team X beats Team Y.
--   Team X, registered in Dhaka / Monipur: A (owner, Rangpur), B (Khulna), C (Sylhet)
--   Team Y, no place of its own:           P1 (owner, Chittagong / Agrabad, 120 runs), P2 (Chittagong / Halishahar, 60 runs)

begin;

create temp table who (n int, name text, district text, area text, side text) on commit drop;
insert into who values (1, 'A', 'Rangpur', 'Dhap', 'a'), (2, 'B', 'Khulna', 'Boyra', 'a'), (3, 'C', 'Sylhet', 'Ambarkhana', 'a'),
  (4, 'P1', 'Chittagong', 'Agrabad', 'b'), (5, 'P2', 'Chittagong', 'Halishahar', 'b');
create function pg_temp.pid(n int) returns uuid language sql as $$ select ('fca00000-0000-4000-8000-00000000000' || n)::uuid $$;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select pg_temp.pid(n), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'place-test-' || n || '@example.invalid',
  '{"provider":"email","providers":[]}'::jsonb, '{}'::jsonb, now(), now() from who;
insert into public.profiles (id, full_name, district, area) select pg_temp.pid(n), name, district, area from who
on conflict (id) do update set full_name = excluded.full_name, district = excluded.district, area = excluded.area;
insert into public.teams (id, name, short_name, area, district) values
  ('fcb00000-0000-4000-8000-000000000001', 'Team X', 'TMX', 'Monipur', 'Dhaka'),
  ('fcb00000-0000-4000-8000-000000000002', 'Team Y', 'TMY', null, null);
insert into public.team_members (team_id, profile_id, role)
select ('fcb00000-0000-4000-8000-00000000000' || case side when 'a' then 1 else 2 end)::uuid, pg_temp.pid(n),
  case when n in (1, 4) then 'owner' else 'player' end from who;
insert into public.tournaments (id, name, city, venue, start_date, end_date, match_format, competition, teams_planned,
  ball, side_format, players_per_side, min_squad, max_squad)
values ('fcc00000-0000-4000-8000-000000000001', 'Scenario Cup', 'Sylhet', 'Ground', current_date, current_date + 5,
  'T20', 'league', 4, 'Tennis', 'gully_6', 6, 6, 8);
insert into public.matches (id, tournament_id, fixture_ref, team_a_name, team_a_short, team_a_tone, team_b_name, team_b_short,
  team_b_tone, overs_limit, status)
values ('fcd00000-0000-4000-8000-000000000001', 'fcc00000-0000-4000-8000-000000000001', 'tournament-scenario',
  'Team X', 'TMX', 'neutral', 'Team Y', 'TMY', 'neutral', 20, 'live');
insert into public.match_players (match_id, key, side, name, profile_id, in_playing_xi, sort_order)
select 'fcd00000-0000-4000-8000-000000000001', pg_temp.pid(n)::text, side, name, pg_temp.pid(n), true, n from who;
insert into public.tournament_fixtures (tournament_id, number, stage, round, home_team_id, away_team_id, match_date, start_min, match_id, status)
values ('fcc00000-0000-4000-8000-000000000001', 1, 'League', 0, 'fcb00000-0000-4000-8000-000000000001',
  'fcb00000-0000-4000-8000-000000000002', current_date, 540, 'fcd00000-0000-4000-8000-000000000001', 'scheduled');
-- P1 hits 20 sixes, P2 hits 10.
insert into public.ball_events (id, match_id, innings, kind, striker_key, non_striker_key, bowler_key, delivery_kind, runs, total_runs, is_legal)
select gen_random_uuid(), 'fcd00000-0000-4000-8000-000000000001', 1, 'delivery', pg_temp.pid(case when n <= 20 then 4 else 5 end)::text,
  pg_temp.pid(case when n <= 20 then 5 else 4 end)::text, pg_temp.pid(1)::text, 'runs', 6, 6, true from generate_series(1, 30) n;
update public.matches set status = 'completed', completed_at = now(), winner_side = 'a', result_type = 'wickets', result_margin = 5,
  team_a_runs = 181, team_a_wickets = 0, team_b_runs = 180, team_b_wickets = 0
where id = 'fcd00000-0000-4000-8000-000000000001';

create function pg_temp.check_board(p_kind text, p_division text, p_area text, p_want text) returns void language plpgsql as $$
declare v_got text;
begin
  if p_kind = 'players' then
    select string_agg(name || ' ' || runs, ', ' order by runs desc) into v_got from public.leaderboard_players('runs', p_division, (select id from public.areas where name = p_area))
    where profile_id::text like 'fca00000-%';
  else
    select string_agg(name || ' ' || runs, ', ' order by runs desc) into v_got from public.leaderboard_teams('total-runs', p_division, (select id from public.areas where name = p_area))
    where team_id::text like 'fcb00000-%';
  end if;
  if v_got is distinct from p_want then
    raise exception 'FAIL % in % / %: got <%>, want <%>', p_kind, p_division, p_area, v_got, p_want;
  end if;
end $$;

select set_config('request.jwt.claim.sub', pg_temp.pid(4)::text, true);
set local role authenticated;
-- Both Chittagong players rank together in the district and the country, but each only in their own area.
select pg_temp.check_board('players', 'Chattogram', null, 'P1 120, P2 60');
select pg_temp.check_board('players', 'Chattogram', 'Agrabad', 'P1 120');
select pg_temp.check_board('players', 'Chattogram', 'Halishahar', 'P2 60');
select pg_temp.check_board('players', null, null, 'P1 120, P2 60');
select pg_temp.check_board('players', 'Dhaka', null, null);
-- Team X ranks where the team is registered, wherever its players or owner come from.
select pg_temp.check_board('teams', 'Dhaka', null, 'Team X 181');
select pg_temp.check_board('teams', 'Dhaka', 'Monipur', 'Team X 181');
select pg_temp.check_board('teams', null, null, 'Team X 181, Team Y 180');
select pg_temp.check_board('teams', 'Rangpur', null, null);
select pg_temp.check_board('teams', 'Khulna', null, null);
select pg_temp.check_board('teams', 'Sylhet', null, null);

-- Player P1 moves from Chattogram to Rangpur: their runs move with them, and P2 stays.
update public.profiles set area_id = (select id from public.areas where name = 'Dhap') where id = pg_temp.pid(4);
select pg_temp.check_board('players', 'Rangpur', 'Dhap', 'P1 120');
select pg_temp.check_board('players', 'Chattogram', null, 'P2 60');
select pg_temp.check_board('players', null, null, 'P1 120, P2 60');
-- Team Y has no place of its own, so it follows its owner P1. Team X does not move.
select pg_temp.check_board('teams', 'Rangpur', null, 'Team Y 180');
select pg_temp.check_board('teams', 'Dhaka', null, 'Team X 181');

-- P1 is not in Team X and cannot move it.
update public.teams set area_id = (select id from public.areas where name = 'Tajhat') where id = 'fcb00000-0000-4000-8000-000000000001';
select pg_temp.check_board('teams', 'Dhaka', 'Monipur', 'Team X 181');
-- Its owner A can: the team leaves Dhaka and ranks in Rangpur with its whole record. Its players' own places are untouched.
select set_config('request.jwt.claim.sub', pg_temp.pid(1)::text, true);
update public.teams set area_id = (select id from public.areas where name = 'Tajhat') where id = 'fcb00000-0000-4000-8000-000000000001';
select pg_temp.check_board('teams', 'Dhaka', null, null);
select pg_temp.check_board('teams', 'Rangpur', 'Tajhat', 'Team X 181');
select pg_temp.check_board('teams', 'Rangpur', null, 'Team X 181, Team Y 180');
select pg_temp.check_board('teams', null, null, 'Team X 181, Team Y 180');
-- Member B moves to Dhaka: Team X stays in Rangpur.
select set_config('request.jwt.claim.sub', pg_temp.pid(2)::text, true);
update public.profiles set area_id = (select id from public.areas where name = 'Mirpur') where id = pg_temp.pid(2);
select pg_temp.check_board('teams', 'Dhaka', null, null);
select pg_temp.check_board('teams', 'Rangpur', null, 'Team X 181, Team Y 180');
rollback;
