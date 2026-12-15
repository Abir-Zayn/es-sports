-- Verification for when a team is busy (migration 20261216150000).
--
-- Run as an administrator (SQL editor) after the migration is applied. Paste this whole file. Everything runs
-- inside one transaction that is rolled back. Any failed assertion raises an exception that starts with FAIL.

begin;

insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('f7a00000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  'team-busy-test-1@example.invalid', '{"provider":"email","providers":[]}', '{"full_name":"Team busy test"}', now(), now());
insert into public.profiles (id, full_name) values ('f7a00000-0000-4000-8000-000000000001', 'Team busy test') on conflict (id) do nothing;
select set_config('request.jwt.claims', '{"sub":"f7a00000-0000-4000-8000-000000000001","role":"authenticated"}', true);

do $$
declare cup uuid := 'f7c00000-0000-4000-8000-00000000000a'; x uuid := 'f7b00000-0000-4000-8000-00000000000a';
begin
  perform public.create_tournament(jsonb_build_object('id', cup, 'name', 'Busy Cup', 'city', 'Chattogram', 'venue', 'Main Ground',
    'start_date', current_date, 'end_date', current_date, 'match_format', 'T20', 'competition', 'league',
    'teams_planned', 4, 'ball', 'Tennis', 'side_format', 'standard_11', 'players_per_side', 11, 'min_squad', 11, 'max_squad', 16));
  perform public.create_tournament_team(cup, x, 'Busy XI', 'BXI', 'neutral');
  update public.teams set registered_at = null where id = x;
  if public.team_busy_reason(x) is distinct from 'Still a draft. Register it with 4 players first.' then raise exception 'FAIL a: a draft team is not free'; end if;
  update public.teams set registered_at = now() where id = x;

  if public.team_busy_reason(x) is distinct from 'Playing in Busy Cup' then raise exception 'FAIL b: busy through the last day'; end if;
  if public.team_busy_reason(x, cup) is not null then raise exception 'FAIL c: the tournament being joined does not count'; end if;

  update public.tournaments set start_date = current_date - 2, end_date = current_date - 1 where id = cup;
  if public.team_busy_reason(x) is not null then raise exception 'FAIL d: a tournament past its end date, never closed, holds no team'; end if;

  update public.tournaments set end_date = current_date + 1, closed_at = now() where id = cup;
  if public.team_busy_reason(x) is not null then raise exception 'FAIL e: a closed tournament holds no team'; end if;
  raise notice 'team busy verification passed';
end $$;

rollback;
