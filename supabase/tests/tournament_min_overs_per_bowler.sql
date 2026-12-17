-- Run after the migrations on a disposable database. Every test change is rolled back.
begin;
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('f9a00000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  'min-overs@example.invalid', '{"provider":"email","providers":[]}', '{"full_name":"Owner"}', now(), now());
insert into public.profiles (id, full_name) values ('f9a00000-0000-4000-8000-000000000001', 'Owner') on conflict (id) do nothing;
select set_config('request.jwt.claims', '{"sub":"f9a00000-0000-4000-8000-000000000001","role":"authenticated"}', true);
do $$
declare
  p jsonb := jsonb_build_object('name', 'Bowling Cup', 'city', 'Chattogram', 'venue', 'Ground', 'start_date', current_date, 'end_date', current_date,
    'overs', 20, 'competition', 'league', 'teams_planned', 6, 'ball', 'Tennis', 'side_format', 'custom', 'players_per_side', 11, 'min_squad', 11, 'max_squad', 11);
  with_rule uuid := 'f9c00000-0000-4000-8000-000000000001'; without_rule uuid := 'f9c00000-0000-4000-8000-000000000002';
  m public.matches; code text;
begin
  perform public.create_tournament(p || jsonb_build_object('id', with_rule, 'min_overs_per_bowler', 5));
  perform public.create_tournament(p || jsonb_build_object('id', without_rule));
  if (select min_overs_per_bowler from public.tournaments where id = with_rule) is distinct from 5
    or (select min_overs_per_bowler from public.tournaments where id = without_rule) is not null then raise exception 'FAIL stored'; end if;
  begin perform public.create_tournament(p || jsonb_build_object('id', gen_random_uuid(), 'min_overs_per_bowler', 11));
  exception when others then code := sqlstate; end;
  if code is distinct from '22023' then raise exception 'FAIL more than half: %', code; end if;

  insert into public.matches (tournament_id, team_a_name, team_a_short, team_a_tone, team_b_name, team_b_short, team_b_tone, overs_limit)
    values (with_rule, 'Alpha', 'ALP', 'blue', 'Bravo', 'BRV', 'yellow', 20) returning * into m;
  if m.min_overs_per_bowler is distinct from 5 then raise exception 'FAIL copied'; end if;
  insert into public.matches (tournament_id, team_a_name, team_a_short, team_a_tone, team_b_name, team_b_short, team_b_tone, overs_limit)
    values (with_rule, 'Alpha', 'ALP', 'blue', 'Bravo', 'BRV', 'yellow', 6) returning * into m;
  if m.min_overs_per_bowler is distinct from 3 then raise exception 'FAIL cut to fit'; end if;
  insert into public.matches (tournament_id, team_a_name, team_a_short, team_a_tone, team_b_name, team_b_short, team_b_tone, overs_limit)
    values (without_rule, 'Alpha', 'ALP', 'blue', 'Bravo', 'BRV', 'yellow', 20) returning * into m;
  if m.min_overs_per_bowler is not null then raise exception 'FAIL no rule'; end if;
end $$;
rollback;
