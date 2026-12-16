-- Verification for tournament streaming (migrations 20261209130000 and 20261209130100), spec §7.2.
--
-- Run as an administrator (SQL editor) after both migrations are applied. Paste this whole file. Everything runs
-- inside one transaction that is rolled back. Any failed assertion raises an exception that starts with FAIL.
--
-- Fixture accounts: 1 tournament owner, 2 moderator, 3 stranger, 4 scorer of the tournament match.

begin;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select ('5e700000-0000-4000-8000-00000000000' || n)::uuid, '00000000-0000-0000-0000-000000000000', 'authenticated',
  'authenticated', 'streaming-test-' || n || '@example.invalid', '{"provider":"email","providers":[]}'::jsonb,
  jsonb_build_object('full_name', 'Streaming test ' || n), now(), now()
from generate_series(1, 4) n;
insert into public.profiles (id, full_name)
select id, 'Streaming test' from auth.users where email like 'streaming-test-%' on conflict (id) do nothing;

-- Grants: anon only reaches the snapshot; nobody reads the token table directly.
do $$
begin
  if has_table_privilege('anon', 'public.tournament_streams', 'select')
    or has_table_privilege('anon', 'public.tournaments', 'select')
    or has_table_privilege('anon', 'public.matches', 'select')
    or has_table_privilege('anon', 'public.ball_events', 'select')
    or has_table_privilege('authenticated', 'public.tournament_stream_tokens', 'select')
    or has_table_privilege('authenticated', 'public.tournament_streams', 'insert, update, delete')
    or not has_table_privilege('authenticated', 'public.tournament_streams', 'select') then
    raise exception 'FAIL grants: tables';
  end if;
  if not has_function_privilege('anon', 'public.get_public_overlay_snapshot(text)', 'execute')
    or has_function_privilege('anon', 'public.upsert_tournament_stream(uuid, text, text, boolean)', 'execute')
    or has_function_privilege('anon', 'public.get_tournament_stream_admin(uuid, uuid)', 'execute')
    or has_function_privilege('authenticated', 'public.overlay_batter(uuid, smallint, text)', 'execute') then
    raise exception 'FAIL grants: functions';
  end if;
end $$;

select set_config('request.jwt.claims', '{"sub":"5e700000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select public.create_tournament(jsonb_build_object('id', '5e710000-0000-4000-8000-000000000001', 'name', 'Stream Cup',
  'city', 'Dhaka', 'venue', 'Ground', 'start_date', current_date + 1, 'end_date', current_date + 3, 'match_format', 'T20',
  'overs', 20, 'competition', 'league', 'teams_planned', 4, 'ball', 'Tennis', 'side_format', 'gully_6',
  'players_per_side', 6, 'min_squad', 6, 'max_squad', 8));
reset role;

insert into public.tournament_staff (tournament_id, user_id, role)
values ('5e710000-0000-4000-8000-000000000001', '5e700000-0000-4000-8000-000000000002', 'moderator');
insert into public.matches (id, tournament_id, fixture_ref, created_by, team_a_name, team_a_short, team_a_tone,
  team_b_name, team_b_short, team_b_tone, overs_limit, status, toss_winner_side, toss_decision)
values ('5e720000-0000-4000-8000-000000000001', '5e710000-0000-4000-8000-000000000001', 'tournament-stream',
  '5e700000-0000-4000-8000-000000000001', 'Dhaka Kings', 'DHK', 'blue', 'Sylhet Stars', 'SYL', 'yellow', 20, 'live', 'b', 'bowl');
insert into public.match_scorers (match_id, user_id)
values ('5e720000-0000-4000-8000-000000000001', '5e700000-0000-4000-8000-000000000004');
insert into public.match_players (match_id, key, side, name, in_playing_xi, sort_order) values
  ('5e720000-0000-4000-8000-000000000001', 'a1', 'a', 'Opener One', true, 1),
  ('5e720000-0000-4000-8000-000000000001', 'a2', 'a', 'Opener Two', true, 2),
  ('5e720000-0000-4000-8000-000000000001', 'b1', 'b', 'Quick Bowler', true, 1);
-- Toss: Sylhet won and bowled, so Dhaka (a) bats. Single (strike swaps), then a four to a2.
insert into public.ball_events (id, match_id, innings, kind, striker_key, non_striker_key, bowler_key, delivery_kind, runs, total_runs, is_legal) values
  ('5e730000-0000-4000-8000-000000000001', '5e720000-0000-4000-8000-000000000001', 1, 'innings_start', 'a1', 'a2', 'b1', null, null, null, null),
  ('5e730000-0000-4000-8000-000000000002', '5e720000-0000-4000-8000-000000000001', 1, 'delivery', 'a1', 'a2', 'b1', 'runs', 1, 1, true),
  ('5e730000-0000-4000-8000-000000000003', '5e720000-0000-4000-8000-000000000001', 1, 'delivery', 'a2', 'a1', 'b1', 'runs', 4, 4, true);

-- Expects p_sql to fail with p_code.
create function pg_temp.expect_error(p_sql text, p_code text, p_label text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'FAIL %: no error', p_label;
exception when others then
  if sqlstate is distinct from p_code then raise exception 'FAIL %: got % %', p_label, sqlstate, sqlerrm; end if;
end $$;
create function pg_temp.as_user(n int) returns void language sql as $$
  select set_config('request.jwt.claims', '{"sub":"5e700000-0000-4000-8000-00000000000' || n || '","role":"authenticated"}', true);
$$;

set local role authenticated;
do $$
declare t uuid := '5e710000-0000-4000-8000-000000000001'; m uuid := '5e720000-0000-4000-8000-000000000001';
  v_token text; v_old text; v_snap jsonb;
begin
  -- 1) Owner writes; 6) live without a link and 5) a Facebook Group are 22023.
  perform pg_temp.as_user(1);
  perform pg_temp.expect_error(format('select public.upsert_tournament_stream(%L, null, null, true)', t), '22023', '6 live without url');
  perform pg_temp.expect_error(format('select public.upsert_tournament_stream(%L, null, %L, false)', t,
    'https://www.facebook.com/groups/123'), '22023', '5 facebook group');
  perform pg_temp.expect_error(format('select public.upsert_tournament_stream(%L, null, %L, false)', t,
    'https://m.facebook.com/groups/mycricketgroup'), '22023', '5 mobile facebook group');
  perform pg_temp.expect_error(format('select public.upsert_tournament_stream(%L, %L, null, false)', t,
    'http://youtube.com/watch?v=abc'), '22023', 'non-https youtube');
  if (public.upsert_tournament_stream(t, ' https://youtu.be/dQw4w9WgXcQ ', '', true)).youtube_url
    is distinct from 'https://youtu.be/dQw4w9WgXcQ' then
    raise exception 'FAIL 1: owner upsert did not trim and save';
  end if;
  if (select facebook_url from public.tournament_streams where tournament_id = t) is not null then
    raise exception 'FAIL 1: empty facebook link must be null';
  end if;

  -- 2) Moderator and 3) stranger are 42501; neither sees the token.
  perform pg_temp.as_user(2);
  perform pg_temp.expect_error(format('select public.upsert_tournament_stream(%L, null, null, false)', t), '42501', '2 moderator');
  perform pg_temp.expect_error(format('select public.get_tournament_stream_admin(%L)', t), '42501', '2 moderator token');
  perform pg_temp.as_user(3);
  perform pg_temp.expect_error(format('select public.upsert_tournament_stream(%L, null, null, false)', t), '42501', '3 stranger');
  perform pg_temp.expect_error(format('select public.get_tournament_stream_admin(%L, %L)', t, m), '42501', '3 stranger token');
  if (select count(*) from public.tournament_streams where tournament_id = t) <> 1 then
    raise exception 'FAIL read: signed-in users read the public stream row';
  end if;

  -- Scorer: reads the token for their match and controls the overlay.
  perform pg_temp.as_user(4);
  v_old := public.get_tournament_stream_admin(t, m) ->> 'overlay_token';
  if v_old !~ '^[0-9a-f]{48}$' then raise exception 'FAIL scorer token: %', v_old; end if;
  perform public.set_tournament_overlay_state(t, m, '{"color":"yellow","active_graphic":"Lineup"}');
  perform pg_temp.expect_error(format('select public.set_tournament_overlay_state(%L, %L, %L)', t, m,
    '{"active_graphic":"Scorecard"}'), '22023', 'bad graphic');
  perform pg_temp.expect_error(format('select public.set_tournament_overlay_state(%L, %L, %L)', t, m,
    '{"extra":1}'), '22023', 'unknown key');
  perform pg_temp.as_user(2);
  perform pg_temp.expect_error(format('select public.set_tournament_overlay_state(%L, %L, %L)', t, m,
    '{"flashes":false}'), '42501', 'moderator overlay');

  -- Snapshot: a2 on strike with 4 (1), a1 on 1 (1), 5/0 in 0.2, Lineup graphic for both teams.
  execute 'set local role anon';
  v_snap := public.get_public_overlay_snapshot(v_old);
  if v_snap #>> '{match,striker,name}' is distinct from 'Opener Two' or (v_snap #>> '{match,striker,runs}')::int <> 4
    or (v_snap #>> '{match,non_striker,runs}')::int <> 1 or v_snap #>> '{match,score,overs}' <> '0.2'
    or (v_snap #>> '{match,score,runs}')::int <> 5 or v_snap #>> '{match,batting,short}' <> 'DHK'
    or v_snap #>> '{overlay_state,color}' <> 'yellow' or v_snap #>> '{graphic,type}' <> 'Lineup'
    or jsonb_array_length(v_snap #> '{graphic,data,team_a,players}') <> 2 then
    raise exception 'FAIL snapshot: %', v_snap;
  end if;
  if v_snap::text ~* 'email|phone|profile_id|overlay_token' then raise exception 'FAIL snapshot leaks private keys'; end if;
  if public.get_public_overlay_snapshot('not-a-token') is not null then raise exception 'FAIL bad token'; end if;
  execute 'set local role authenticated';

  -- 7) Rotation: owner only; the old token stops working.
  perform pg_temp.as_user(4);
  perform pg_temp.expect_error(format('select public.rotate_tournament_overlay_token(%L)', t), '42501', '7 scorer rotate');
  perform pg_temp.as_user(1);
  v_token := public.rotate_tournament_overlay_token(t);
  if v_token = v_old or public.get_public_overlay_snapshot(v_old) is not null
    or public.get_public_overlay_snapshot(v_token) is null then
    raise exception 'FAIL 7: rotation';
  end if;
end $$;

-- 4) Closed tournament: owner writes are ET014 (begin_tournament_change), like every tournament change.
--    Token rotation still works, since it only revokes a leaked URL (migration 20261209140000).
reset role;
update public.tournaments set closed_at = now() where id = '5e710000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.as_user(1);
select pg_temp.expect_error($$select public.upsert_tournament_stream('5e710000-0000-4000-8000-000000000001', null, null, false)$$,
  'ET014', '4 closed tournament');
select pg_temp.expect_error($$select public.set_tournament_overlay_state('5e710000-0000-4000-8000-000000000001', null, '{"flashes":false}')$$,
  'ET014', '4 closed overlay');
do $$
begin
  if public.rotate_tournament_overlay_token('5e710000-0000-4000-8000-000000000001') !~ '^[0-9a-f]{48}$' then
    raise exception 'FAIL 4: rotation on a closed tournament';
  end if;
end $$;

-- 8) anon cannot read the tables directly.
set local role anon;
select pg_temp.expect_error('select 1 from public.tournament_streams', '42501', '8 anon streams');
select pg_temp.expect_error('select 1 from public.ball_events', '42501', '8 anon ball_events');

reset role;
rollback;
