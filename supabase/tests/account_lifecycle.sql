begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(30);

create function public.lifecycle_test_login(p_user uuid) returns void language plpgsql as $$
declare sid uuid := gen_random_uuid();
begin
  insert into auth.sessions (id, user_id, created_at, updated_at) values (sid, p_user, clock_timestamp(), clock_timestamp());
  perform set_config('request.jwt.claims',
    jsonb_build_object('sub', p_user, 'role', 'authenticated', 'session_id', sid)::text, true);
end $$;

insert into auth.users (id, email, raw_user_meta_data)
values ('42000000-0000-4000-8000-000000000001', 'lifecycle-player@example.invalid', '{"full_name":"Lifecycle Player"}'),
  ('42000000-0000-4000-8000-000000000002', 'lifecycle-admin@example.invalid', '{"full_name":"Lifecycle Admin"}');
do $$ begin perform public.lifecycle_test_login('42000000-0000-4000-8000-000000000001'); end $$;
select is(public.account_state()->>'status', 'active', 'new account is active');
select throws_ok($$select public.change_account('deactivate', 10)$$, '22023', 'Choose an available duration', 'rejects invalid duration');
insert into public.push_tokens (user_id, token, platform)
values (auth.uid(), 'ExpoPushToken[lifecycle-test]', 'android');
select lives_ok($$select public.change_account('deactivate', 7)$$, 'schedules deactivation');
select ok(not account_private.discoverable(auth.uid()), 'deactivated account is hidden');
select ok(not exists (select from public.push_tokens where user_id = auth.uid()), 'push tokens revoked');
select throws_ok($$select public.account_state()$$, '42501', 'Sign in again', 'revoked session cannot reopen account');
select throws_ok($$select account_private.check_api_access()$$, '42501', 'Account access is unavailable', 'API rejects revoked tokens');
select throws_ok($$insert into public.push_tokens (user_id, token, platform)
  values (auth.uid(), 'ExpoPushToken[lifecycle-blocked]', 'android')$$,
  'EL001', 'This account is not available', 'cannot re-register a push token while inactive');
do $$ begin perform public.lifecycle_test_login('42000000-0000-4000-8000-000000000001'); end $$;
select is(public.account_state()->>'reactivated', 'true', 'new login reactivates an account early');
select lives_ok($$select public.change_account('deactivate', 30)$$, 'can deactivate again');
update account_private.lifecycle set deactivated_until = now() - interval '1 second' where user_id = auth.uid();
select ok(account_private.discoverable(auth.uid()), 'timed expiry makes account discoverable without login');
do $$ begin perform public.lifecycle_test_login('42000000-0000-4000-8000-000000000001'); end $$;
do $$ begin perform public.account_state(); end $$;

insert into public.teams (id, name, short_name) values
  ('42000000-0000-4000-8000-000000000011', 'Delegated Team', 'DT'),
  ('42000000-0000-4000-8000-000000000012', 'Archived Team', 'AT');
insert into public.team_members (team_id, profile_id, role) values
  ('42000000-0000-4000-8000-000000000011', auth.uid(), 'owner'),
  ('42000000-0000-4000-8000-000000000011', '42000000-0000-4000-8000-000000000002', 'admin'),
  ('42000000-0000-4000-8000-000000000012', auth.uid(), 'owner');

insert into public.tournaments (id, owner_id, name, city, venue, start_date, end_date, match_format, competition, teams_planned,
  ball, side_format, players_per_side, min_squad, max_squad)
values ('42000000-0000-4000-8000-000000000031', '42000000-0000-4000-8000-000000000002',
  'Lifecycle Cup', 'Dhaka', 'City Ground', current_date, current_date + 1, 'T20', 'league', 4,
  'Tennis', 'gully_6', 6, 6, 8);
insert into public.tournament_teams (tournament_id, team_id) values
  ('42000000-0000-4000-8000-000000000031', '42000000-0000-4000-8000-000000000011');
insert into public.tournament_squads (tournament_id, team_id, profile_id) values
  ('42000000-0000-4000-8000-000000000031', '42000000-0000-4000-8000-000000000011', auth.uid());
select throws_ok($$select public.change_account('deactivate', 90)$$, 'EL002',
  'Finish your tournament or hand over scoring first', 'ongoing tournament blocks deactivation');

insert into public.matches (id, created_by, team_a_name, team_a_short, team_a_tone, team_b_name, team_b_short, team_b_tone, status)
values ('42000000-0000-4000-8000-000000000021', auth.uid(), 'Alpha', 'ALP', 'blue', 'Beta', 'BET', 'yellow', 'live');
insert into public.match_players (match_id, key, side, name, profile_id, in_playing_xi, sort_order)
values ('42000000-0000-4000-8000-000000000021', auth.uid()::text, 'a', 'Lifecycle Player', auth.uid(), true, 0),
       ('42000000-0000-4000-8000-000000000021', 'bat2', 'a', 'Second Batter', null, true, 1),
       ('42000000-0000-4000-8000-000000000021', 'bowl1', 'b', 'Bowler', null, true, 0);
insert into public.ball_events (id, match_id, innings, kind, striker_key, non_striker_key, bowler_key, delivery_kind, runs, total_runs, is_legal)
values ('42000000-0000-4000-8000-000000000022', '42000000-0000-4000-8000-000000000021',
  1, 'delivery', auth.uid()::text, 'bat2', 'bowl1', 'runs', 4, 4, true);
select throws_ok($$select public.change_account('delete')$$, '22023', 'Confirmation required', 'requires the delete word');
select lives_ok($$select public.change_account('delete', null, 'DELETE')$$, 'ongoing play does not block deletion');
select is((select role from public.team_members where team_id = '42000000-0000-4000-8000-000000000011'
  and profile_id = '42000000-0000-4000-8000-000000000002'), 'owner', 'eligible admin succeeds');
select ok((select account_archived_at is not null from public.teams where id = '42000000-0000-4000-8000-000000000012'), 'team without successor archived');
select ok((select scoring_halted_at is not null and result_type is null from public.matches
  where id = '42000000-0000-4000-8000-000000000021'), 'live scoring halted without a result');
select ok(not exists (select from public.tournament_squads where profile_id = auth.uid()), 'active squad membership removed');
do $$ begin perform public.lifecycle_test_login('42000000-0000-4000-8000-000000000001'); end $$;
select is(public.account_state()->>'remainingDays', '30', 'new login shows the grace period');
select lives_ok($$select public.change_account('restore')$$, 'restore is available during grace');
select is(public.account_state()->>'status', 'active', 'restore unlocks account');
do $$ begin
  perform public.change_account('delete', null, 'DELETE');
  perform public.lifecycle_test_login('42000000-0000-4000-8000-000000000001');
end $$;
update account_private.lifecycle set deletion_scheduled_at = now() - interval '1 second' where user_id = auth.uid();
select throws_ok($$select public.change_account('restore')$$, 'EL003', 'The recovery period is over', 'late restore denied even before purge');
select ok(not has_function_privilege('authenticated', 'public.prepare_account_purge(uuid)', 'execute'), 'only the worker can prepare a purge');
select ok(not has_function_privilege('authenticated', 'public.due_account_purges()', 'execute'), 'only the worker can claim a purge');
select ok(exists(select from public.due_account_purges() as p(id) where p.id = auth.uid()), 'worker can claim an expired account');
select ok(not exists(select from public.due_account_purges() as p(id) where p.id = auth.uid()), 'another worker cannot claim it before the retry time');
select ok(public.prepare_account_purge(auth.uid()), 'eligible account scrubbed');
select ok((select p.profile_id is null and p.anonymous_player_id is not null and p.name = 'Deleted Player' and e.total_runs = 4
  from public.ball_events e join public.match_players p on p.match_id = e.match_id and p.key = e.striker_key
  where e.id = '42000000-0000-4000-8000-000000000022' and e.striker_key <> auth.uid()::text), 'ball event keeps its score but no account key');
delete from auth.users where id = auth.uid();
select ok(not exists (select from public.profiles where id = auth.uid()), 'hard Auth deletion removes the profile');
select ok(exists (select from public.ball_events where id = '42000000-0000-4000-8000-000000000022')
  and exists (select from public.teams where id = '42000000-0000-4000-8000-000000000012'),
  'hard Auth deletion preserves scores and the archived team');
select * from finish();
rollback;
