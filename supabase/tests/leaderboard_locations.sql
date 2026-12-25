-- Verification for the leaderboards by place. Run as an administrator; everything rolls back.
--
-- Three finished matches of Alpha v Bravo (20 overs) in one tournament, Alpha winning all three; both are regular teams.
--   P1 (Alpha, "Chittagong" / "Agrabad")       each match: 6, 4, bowled by P3
--   P2 (Alpha, "Chattogram" / "ak  khan")      each match: bowls P3 one ball for 1 run
--   P3 (Bravo, "Dhaka" / "Uttara")             each match: 3 balls for 10 runs and 1 wicket, then hits 1
--   P4 (Bravo, no place)                       at the other end, nothing to show
-- Alpha has no place of its own, so it takes its owner P1's. Bravo is in "Dhaka" / "Mirpur".

begin;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select ('fba00000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated',
  'authenticated', 'leaderboard-test-' || n || '@example.invalid', '{"provider":"email","providers":[]}'::jsonb,
  jsonb_build_object('full_name', 'P' || n), now(), now()
from generate_series(1, 4) n;
insert into public.profiles (id, full_name)
select id, raw_user_meta_data ->> 'full_name' from auth.users where email like 'leaderboard-test-%'
on conflict (id) do update set full_name = excluded.full_name;
update public.profiles p set district = v.d, area = v.a
from (values (1, 'Chittagong', 'Agrabad'), (2, ' Chattogram', 'ak  khan'), (3, 'Dhaka', 'Uttara')) v (n, d, a)
where p.id = ('fba00000-0000-4000-8000-00000000000' || v.n)::uuid;

insert into public.teams (id, name, short_name, area, district) values
  ('fbb00000-0000-4000-8000-000000000001', 'LB Alpha', 'ALP', null, null),
  ('fbb00000-0000-4000-8000-000000000002', 'LB Bravo', 'BRV', 'Mirpur', 'Dhaka');
insert into public.team_members (team_id, profile_id, role) values
  ('fbb00000-0000-4000-8000-000000000001', 'fba00000-0000-4000-8000-000000000001', 'owner'),
  ('fbb00000-0000-4000-8000-000000000002', 'fba00000-0000-4000-8000-000000000003', 'owner');
insert into public.tournaments (id, name, city, venue, start_date, end_date, match_format, competition, teams_planned,
  ball, side_format, players_per_side, min_squad, max_squad)
values ('fbc00000-0000-4000-8000-000000000001', 'Place Cup', 'Chattogram', 'Ground', current_date, current_date + 5,
  'T20', 'league', 4, 'Tennis', 'gully_6', 6, 6, 8);

insert into public.matches (id, tournament_id, fixture_ref, team_a_name, team_a_short, team_a_tone, team_b_name, team_b_short,
  team_b_tone, overs_limit, status)
select ('fbd00000-0000-4000-8000-00000000000' || n)::uuid, 'fbc00000-0000-4000-8000-000000000001', 'tournament-place-' || n,
  'LB Alpha', 'ALP', 'neutral', 'LB Bravo', 'BRV', 'neutral', 20, 'live'
from generate_series(1, 3) n;
insert into public.match_players (match_id, key, side, name, profile_id, in_playing_xi, sort_order)
select m.id, p.id::text, case when p.full_name in ('P1', 'P2') then 'a' else 'b' end, p.full_name, p.id, true, 0
from public.matches m cross join public.profiles p
where m.id::text like 'fbd00000-%' and p.id::text like 'fba00000-%';
insert into public.tournament_fixtures (tournament_id, number, stage, round, home_team_id, away_team_id, match_date, start_min, match_id, status)
select 'fbc00000-0000-4000-8000-000000000001', n, 'League', 0, 'fbb00000-0000-4000-8000-000000000001',
  'fbb00000-0000-4000-8000-000000000002', current_date + n, 540, ('fbd00000-0000-4000-8000-00000000000' || n)::uuid, 'scheduled'
from generate_series(1, 3) n;
insert into public.ball_events (id, match_id, innings, kind, striker_key, non_striker_key, bowler_key, delivery_kind, runs,
  total_runs, is_legal, dismissal, out_key)
select gen_random_uuid(), m.id, x.inn, 'delivery', 'fba00000-0000-4000-8000-00000000000' || x.s,
  'fba00000-0000-4000-8000-00000000000' || x.ns, 'fba00000-0000-4000-8000-00000000000' || x.bw, x.kind, x.r, x.r, true, x.dis,
  case when x.kind = 'wicket' then 'fba00000-0000-4000-8000-00000000000' || x.s end
from public.matches m cross join (values
  (1, 1, 1, 2, 3, 'runs', 6, null), (2, 1, 1, 2, 3, 'runs', 4, null), (3, 1, 1, 2, 3, 'wicket', 0, 'Bowled'),
  (4, 2, 3, 4, 2, 'runs', 1, null)
) as x (n, inn, s, ns, bw, kind, r, dis)
where m.id::text like 'fbd00000-%' order by m.id, x.n;
-- Match 3 finished 40 days ago.
update public.matches set status = 'completed', winner_side = 'a', result_type = 'runs', result_margin = 9,
  team_a_runs = 10, team_a_wickets = 1, team_b_runs = 1, team_b_wickets = 0,
  completed_at = now() - case when id::text like '%3' then interval '40 days' else interval '0' end
where id::text like 'fbd00000-%';

create function pg_temp.area(p_name text) returns int language sql as $$ select id from public.areas where name = p_name $$;
create function pg_temp.board(p_metric text, p_division text default null, p_area text default null, p_since timestamptz default null)
returns text language sql as $$
  select string_agg(format('%s %s/%s', name, runs, wickets), '; ' order by ord)
  from public.leaderboard_players(p_metric, p_division, pg_temp.area(p_area), p_since, 6) with ordinality as x (profile_id, name, team_name,
    team_short, matches, innings, runs, balls_faced, fours, sixes, outs, highest, highest_not_out, highest_balls, highest_overs,
    balls_bowled, runs_conceded, wickets, dots, best_wickets, best_runs, best_overs, rank, ord)
  where profile_id::text like 'fba00000-%';
$$;
create function pg_temp.teams(p_metric text, p_division text default null, p_area text default null, p_since timestamptz default null)
returns text language sql as $$
  select string_agg(format('%s %s-%s/%s', name, wins, losses, matches), '; ' order by name)
  from public.leaderboard_teams(p_metric, p_division, pg_temp.area(p_area), p_since) where team_id::text like 'fbb00000-%';
$$;
create function pg_temp.expect(p_what text, p_got text, p_want text) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then raise exception 'FAIL %: got <%>, want <%>', p_what, p_got, p_want; end if;
end $$;

select set_config('request.jwt.claim.sub', 'fba00000-0000-4000-8000-000000000001', true);
do $$
declare v_since timestamptz := now() - interval '7 days';
begin
  if has_function_privilege('anon', 'public.leaderboard_players(text, text, int, timestamptz, int, int)', 'execute')
    or has_function_privilege('anon', 'public.leaderboard_teams(text, text, int, timestamptz, int)', 'execute')
    or has_function_privilege('authenticated', 'public.refresh_match_player_stats(uuid)', 'execute')
    or has_table_privilege('authenticated', 'public.match_player_stats', 'insert, update, delete') then
    raise exception 'FAIL grants';
  end if;
  set local role authenticated;

  -- Place: country, division, local area.
  perform pg_temp.expect('runs, country', pg_temp.board('runs'), 'P1 30/0; P3 3/3');
  perform pg_temp.expect('runs, district', pg_temp.board('runs', 'Chattogram'), 'P1 30/0');
  perform pg_temp.expect('runs, area', pg_temp.board('runs', null, 'Uttara'), 'P3 3/3');
  perform pg_temp.expect('runs, other area', pg_temp.board('runs', 'Dhaka', 'Mirpur'), null);
  perform pg_temp.expect('wickets, district', pg_temp.board('wickets', 'Chattogram'), null);
  -- Every metric, and the time window.
  perform pg_temp.expect('average', pg_temp.board('average'), 'P1 30/0');
  perform pg_temp.expect('average, this week', pg_temp.board('average', null, null, v_since), null);
  perform pg_temp.expect('highest', pg_temp.board('highest'), 'P1 30/0; P3 3/3');
  perform pg_temp.expect('wickets, this week', pg_temp.board('wickets', null, null, v_since), 'P3 2/2');
  perform pg_temp.expect('best figures', pg_temp.board('best-figures'), 'P3 3/3');
  -- Minimum of 6 balls here: P2 bowled 3 and does not qualify.
  perform pg_temp.expect('economy', pg_temp.board('economy'), 'P3 3/3');

  -- Teams: own place, or the owner's.
  perform pg_temp.expect('teams, country', pg_temp.teams('wins'), 'LB Alpha 3-0/3');
  perform pg_temp.expect('teams, owner''s area', pg_temp.teams('wins', 'Chattogram', 'Agrabad'), 'LB Alpha 3-0/3');
  perform pg_temp.expect('teams, own area', pg_temp.teams('win-rate', 'Dhaka', 'Mirpur'), 'LB Bravo 0-3/3');
  perform pg_temp.expect('teams, not the owner''s area', pg_temp.teams('win-rate', 'Dhaka', 'Uttara'), null);
  -- Runs scored, and wickets taken: the other side's fall of wickets.
  perform pg_temp.expect('team totals', (select string_agg(format('%s %s', name, runs), '; ') from public.leaderboard_teams('total-runs')
    where team_id::text like 'fbb00000-%'), 'LB Alpha 30; LB Bravo 3');
  perform pg_temp.expect('team wickets', (select string_agg(format('%s %s', name, wickets), '; ') from public.leaderboard_teams('total-wickets')
    where team_id::text like 'fbb00000-%'), 'LB Bravo 3');
  perform pg_temp.expect('team runs, district, this week', (select string_agg(format('%s %s', name, runs), '; ')
    from public.leaderboard_teams('total-runs', 'Chattogram', null, v_since)), 'LB Alpha 20');
  perform pg_temp.expect('teams, this week', pg_temp.teams('win-rate', null, null, v_since), null);

  begin
    perform public.leaderboard_players('runs; drop', null);
    raise exception 'FAIL: unknown metric accepted';
  exception when sqlstate '22023' then null; end;
  -- The caller's own rank comes back below the last row: P3 is second, with a limit of 1.
  perform set_config('request.jwt.claim.sub', 'fba00000-0000-4000-8000-000000000003', true);
  perform pg_temp.expect('own rank', (select string_agg(name || ' #' || rank, ', ' order by rank)
    from public.leaderboard_players('runs', p_limit => 1)), 'P1 #1, P3 #2');
  perform pg_temp.expect('own team', (select string_agg(name || ' #' || rank || case when mine then ' mine' else '' end, ', ' order by rank)
    from public.leaderboard_teams('total-runs', p_limit => 1)), 'LB Alpha #1, LB Bravo #2 mine');
  reset role;

  -- Same figures as the function that reads every ball.
  if exists (
    (select to_jsonb(x) from public.tournament_player_stats() x where profile_id::text like 'fba00000-%' and runs > 0
     except select to_jsonb(x) - 'rank' from public.leaderboard_players('runs') x)
  ) then raise exception 'FAIL: stored figures differ from the balls'; end if;

  -- Moving house moves the player at once; reopening a match takes it out, finishing it again puts it back.
  update public.profiles set area_id = pg_temp.area('Ambarkhana') where id = 'fba00000-0000-4000-8000-000000000001';
  perform pg_temp.expect('moved', pg_temp.board('runs', 'Sylhet'), 'P1 30/0');
  update public.matches set status = 'live', completed_at = null, winner_side = null, result_type = null, result_margin = null
  where id = 'fbd00000-0000-4000-8000-000000000001';
  if exists (select 1 from public.match_player_stats where match_id = 'fbd00000-0000-4000-8000-000000000001') then
    raise exception 'FAIL: a reopened match kept its figures';
  end if;
  update public.ball_events set voided_at = now()
  where match_id = 'fbd00000-0000-4000-8000-000000000001' and runs = 4;
  update public.matches set status = 'completed', completed_at = now(), winner_side = 'b', result_type = 'runs', result_margin = 1
  where id = 'fbd00000-0000-4000-8000-000000000001';
  perform pg_temp.expect('after a correction', pg_temp.board('runs'), 'P1 26/0; P3 3/3');
  perform pg_temp.expect('teams after a correction', pg_temp.teams('wins'), 'LB Alpha 2-1/3; LB Bravo 1-2/3');

  -- Deleting an account renames the player's key: figures follow, the place does not.
  update public.match_players set key = gen_random_uuid()::text, profile_id = null, name = 'Deleted Player',
    anonymous_player_id = 'fba00000-0000-4000-8000-0000000000ff' where key = 'fba00000-0000-4000-8000-000000000003';
  perform pg_temp.expect('deleted, country', pg_temp.board('wickets'), 'Deleted Player 3/3');
  perform pg_temp.expect('deleted, district', pg_temp.board('wickets', 'Dhaka'), null);

  update public.tournaments set deleted_at = now() where id = 'fbc00000-0000-4000-8000-000000000001';
  perform pg_temp.expect('deleted tournament', pg_temp.board('runs'), null);
end $$;

rollback;
