-- Verification for Test matches (20261216170000_test_matches).
--
-- Run as an administrator (SQL editor, or psql as postgres) after the migration is applied. Everything runs inside
-- one transaction that is rolled back. Any failed assertion raises an exception that starts with FAIL.

begin;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('f4a00000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  'test-match-1@example.invalid', '{"provider":"email","providers":[]}', '{"full_name":"Test match"}', now(), now());
insert into public.profiles (id, full_name) values ('f4a00000-0000-4000-8000-000000000001', 'Test match') on conflict (id) do nothing;

select set_config('t.match', '{"fixture_ref":"friendly-test-match","title":"Test","team_a_name":"Alpha","team_a_short":"ALP",'
  || '"team_a_tone":"blue","team_b_name":"Beta","team_b_short":"BET","team_b_tone":"yellow","overs_limit":90,"match_days":3,'
  || '"venue":"  MA Aziz Stadium ","toss_winner_side":"a","toss_decision":"bat","record_shots":false}', true);
select set_config('request.jwt.claims', '{"sub":"f4a00000-0000-4000-8000-000000000001","role":"authenticated"}', true);

-- `playing` a side of a squad of 12, so the rest are the bench. a1 is the signed-in creator.
create function pg_temp.squads(playing int) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('key', s || n, 'side', s, 'name', s || n, 'sort_order', n, 'in_playing_xi', n <= playing,
    'profile_id', case when s = 'a' and n = 1 then 'f4a00000-0000-4000-8000-000000000001' end))
  from unnest(array['a', 'b']) s, generate_series(1, 12) n
$$;
set local role authenticated;

-- a) A Test keeps its days, its overs a day and a trimmed ground, and its bench.
do $$
declare m uuid := 'f4b00000-0000-4000-8000-000000000001';
begin
  perform public.create_friendly_match(current_setting('t.match')::jsonb || jsonb_build_object('id', m), pg_temp.squads(10));
  if not exists (select 1 from public.matches where id = m and match_days = 3 and overs_limit = 90 and venue = 'MA Aziz Stadium') then
    raise exception 'FAIL a: the Test was not stored as sent';
  end if;
  if (select count(*) from public.match_players where match_id = m and not in_playing_xi) <> 4 then
    raise exception 'FAIL a: the bench was not kept';
  end if;
end $$;

-- b) Refused: 3 or 11 playing, a fifth day, more overs than a day holds, and a Test's overs on an ordinary friendly.
do $$
declare
  c record;
  rejected boolean;
begin
  for c in select * from (values ('3 playing', 3, '{}'::jsonb), ('11 playing', 11, '{}'), ('5 days', 4, '{"match_days":5}'),
    ('101 overs a day', 4, '{"overs_limit":101}'), ('90 overs an innings', 4, '{"match_days":null}')) v(label, playing, patch) loop
    rejected := false;
    begin
      perform public.create_friendly_match(
        current_setting('t.match')::jsonb || jsonb_build_object('id', gen_random_uuid()) || c.patch, pg_temp.squads(c.playing));
    exception when invalid_parameter_value or check_violation then rejected := true;
    end;
    if not rejected then raise exception 'FAIL b: % was accepted', c.label; end if;
  end loop;
end $$;

-- c) Four innings, a declaration and stumps are stored, and a fifth innings is not.
do $$
declare
  m uuid := 'f4b00000-0000-4000-8000-000000000001';
  head uuid;
  e record;
  rejected boolean := false;
begin
  update public.matches set status = 'live', started_at = now() where id = m;
  for e in select * from (values (1, 'innings_start', 'a1', 'a2', 'b1'), (1, 'declare', null, null, null), (2, 'innings_start', 'b1', 'b2', 'a1'),
    (2, 'stumps', null, null, null), (3, 'innings_start', 'b1', 'b2', 'a1'), (4, 'innings_start', 'a1', 'a2', 'b1')) v(innings, kind, s, n, b) loop
    declare id uuid := gen_random_uuid();
    begin
      perform public.append_ball_event(jsonb_build_object('id', id, 'match_id', m, 'innings', e.innings, 'kind', e.kind,
        'striker_key', e.s, 'non_striker_key', e.n, 'bowler_key', e.b), head);
      head := id;
    end;
  end loop;
  perform public.append_ball_event(jsonb_build_object('id', 'f4c00000-0000-4000-8000-000000000001', 'match_id', m, 'innings', 4, 'kind', 'delivery',
    'striker_key', 'a1', 'non_striker_key', 'a2', 'bowler_key', 'b1', 'delivery_kind', 'runs', 'runs', 4, 'total_runs', 4, 'is_legal', true), head);
  if (select count(*) from public.ball_events where match_id = m) <> 7 then raise exception 'FAIL c: an event is missing'; end if;
  begin
    perform public.append_ball_event(jsonb_build_object('id', gen_random_uuid(), 'match_id', m, 'innings', 5, 'kind', 'stumps'),
      'f4c00000-0000-4000-8000-000000000001');
  exception when check_violation then rejected := true;
  end;
  if not rejected then raise exception 'FAIL c: a fifth innings was accepted'; end if;
end $$;

-- d) A draw and a win by an innings are stored; the player's career figures leave the Test out.
do $$
declare
  m uuid := 'f4b00000-0000-4000-8000-000000000001';
  totals jsonb := jsonb_build_object('completed_at', now(), 'team_a_runs', 4, 'team_a_wickets', 0, 'team_a_balls', 1,
    'team_b_runs', 0, 'team_b_wickets', 0, 'team_b_balls', 0);
begin
  perform public.save_match_result(m, totals || '{"result_type":"draw","result_summary":"Match drawn"}',
    'f4c00000-0000-4000-8000-000000000002', 'f4c00000-0000-4000-8000-000000000001');
  if not exists (select 1 from public.matches where id = m and result_type = 'draw' and winner_side is null) then
    raise exception 'FAIL d: the draw was not stored';
  end if;
  perform public.reopen_match(m, 'f4c00000-0000-4000-8000-000000000003', 'f4c00000-0000-4000-8000-000000000002');
  perform public.save_match_result(m, totals || '{"result_type":"innings","winner_side":"a","result_margin":12,"result_summary":"Alpha won"}',
    'f4c00000-0000-4000-8000-000000000004', 'f4c00000-0000-4000-8000-000000000003');
  if not exists (select 1 from public.matches where id = m and result_type = 'innings' and result_margin = 12) then
    raise exception 'FAIL d: the win by an innings was not stored';
  end if;
  if exists (select 1 from public.player_match_figures where match_id = m) then
    raise exception 'FAIL d: a Test reached the career figures';
  end if;
end $$;

-- e) Only a Test can be drawn.
reset role;
do $$
declare rejected boolean := false;
begin
  begin
    insert into public.matches (created_by, team_a_name, team_a_short, team_a_tone, team_b_name, team_b_short, team_b_tone, status, result_type)
    values ('f4a00000-0000-4000-8000-000000000001', 'Alpha', 'ALP', 'blue', 'Beta', 'BET', 'yellow', 'completed', 'draw');
  exception when check_violation then rejected := true;
  end;
  if not rejected then raise exception 'FAIL e: a limited-overs match was drawn'; end if;
end $$;

rollback;

do $$ begin raise notice 'test_matches verification passed'; end $$;
