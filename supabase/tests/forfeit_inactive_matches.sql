-- Verification for 5-hour auto-forfeit of inactive live tournament matches.
-- Run as an administrator; everything rolls back.

begin;

insert into auth.users (id, email) values
  ('f0f00000-0000-4000-8000-000000000001', 'forfeit-owner@test.local'),
  ('f0f00000-0000-4000-8000-000000000002', 'forfeit-scorer@test.local'),
  ('f0f00000-0000-4000-8000-000000000003', 'forfeit-other@test.local')
on conflict (id) do nothing;

insert into public.tournaments (id, created_by, name, city, venue, start_date, end_date, match_format, competition,
  teams_planned, ball, side_format, players_per_side, min_squad, max_squad)
values ('f0f10000-0000-4000-8000-000000000001', 'f0f00000-0000-4000-8000-000000000001', 'Forfeit Cup', 'Dhaka',
  'Ground', current_date, current_date + 5, 'T20', 'league-knockout', 4, 'Tennis', 'gully_6', 6, 6, 8);

insert into public.teams (id, name, short_name) values
  ('f0f20000-0000-4000-8000-00000000000a', 'Alpha', 'ALP'),
  ('f0f20000-0000-4000-8000-00000000000b', 'Bravo', 'BRV'),
  ('f0f20000-0000-4000-8000-00000000000c', 'Charlie', 'CHA'),
  ('f0f20000-0000-4000-8000-00000000000d', 'Delta', 'DEL');

insert into public.tournament_teams (tournament_id, team_id)
select 'f0f10000-0000-4000-8000-000000000001', id from public.teams where id::text like 'f0f20000-%';

-- 1) Stale live tournament match (> 5h inactive), 2) Fresh live tournament match (< 5h), 3) Stale live friendly (> 5h).
insert into public.matches (id, tournament_id, fixture_ref, created_by, team_a_name, team_a_short, team_a_tone,
  team_b_name, team_b_short, team_b_tone, overs_limit, status, started_at)
values
  ('f0f30000-0000-4000-8000-000000000001', 'f0f10000-0000-4000-8000-000000000001', 'tournament-stale',
   'f0f00000-0000-4000-8000-000000000001', 'Alpha', 'ALP', 'neutral', 'Bravo', 'BRV', 'neutral', 20, 'live', now() - interval '6 hours'),
  ('f0f30000-0000-4000-8000-000000000002', 'f0f10000-0000-4000-8000-000000000001', 'tournament-fresh',
   'f0f00000-0000-4000-8000-000000000001', 'Charlie', 'CHA', 'neutral', 'Delta', 'DEL', 'neutral', 20, 'live', now() - interval '2 hours'),
  ('f0f30000-0000-4000-8000-000000000003', null, 'friendly-stale',
   'f0f00000-0000-4000-8000-000000000002', 'Alpha', 'ALP', 'neutral', 'Bravo', 'BRV', 'neutral', 20, 'live', now() - interval '6 hours');

-- Backdate scoring_activity_at for stale matches (trigger sets it to now() on insert).
update public.matches set scoring_activity_at = now() - interval '5 hours 10 minutes'
where id in ('f0f30000-0000-4000-8000-000000000001', 'f0f30000-0000-4000-8000-000000000003');
update public.matches set scoring_activity_at = now() - interval '4 hours 50 minutes'
where id = 'f0f30000-0000-4000-8000-000000000002';

insert into public.match_scorers (match_id, user_id) values
  ('f0f30000-0000-4000-8000-000000000001', 'f0f00000-0000-4000-8000-000000000002'),
  ('f0f30000-0000-4000-8000-000000000002', 'f0f00000-0000-4000-8000-000000000002');

insert into public.scorer_handover (id, match_id, from_user, to_user, initiated_by, status, created_at, expires_at)
values ('f0f40000-0000-4000-8000-000000000001', 'f0f30000-0000-4000-8000-000000000001',
  'f0f00000-0000-4000-8000-000000000002', 'f0f00000-0000-4000-8000-000000000003',
  'f0f00000-0000-4000-8000-000000000002', 'pending', now(), now() + interval '15 minutes');

insert into public.tournament_fixtures (tournament_id, number, stage, round, home_team_id, away_team_id, match_date, start_min, match_id)
values ('f0f10000-0000-4000-8000-000000000001', 1, 'League', 0,
  'f0f20000-0000-4000-8000-00000000000a', 'f0f20000-0000-4000-8000-00000000000b',
  current_date, 540, 'f0f30000-0000-4000-8000-000000000001');

do $$
declare
  v_forfeited integer;
  v_err text;
begin
  -- Run the 5-hour sweep.
  v_forfeited := public.forfeit_inactive_matches();
  if v_forfeited <> 1 then
    raise exception 'FAIL sweep count: expected 1 forfeited match, got %', v_forfeited;
  end if;

  if not exists (
    select 1 from public.matches where id = 'f0f30000-0000-4000-8000-000000000001'
      and status = 'forfeited' and forfeited_at is not null and scoring_halted_at is not null
      and winner_side is null and result_type is null
  ) then
    raise exception 'FAIL stale tournament match was not forfeited cleanly';
  end if;

  if (select status from public.matches where id = 'f0f30000-0000-4000-8000-000000000002') <> 'live' then
    raise exception 'FAIL fresh tournament match (< 5h) must remain live';
  end if;

  if (select status from public.matches where id = 'f0f30000-0000-4000-8000-000000000003') <> 'live' then
    raise exception 'FAIL stale friendly match must remain live';
  end if;

  if (select status from public.scorer_handover where id = 'f0f40000-0000-4000-8000-000000000001') <> 'cancelled' then
    raise exception 'FAIL pending handover must be cancelled on forfeit';
  end if;

  -- Forfeited match must not award played/points/NRR in tournament_standings.
  if exists (
    select 1 from public.tournament_standings
    where tournament_id = 'f0f10000-0000-4000-8000-000000000001' and (played <> 0 or points <> 0 or nrr is not null)
  ) then
    raise exception 'FAIL forfeited match polluted tournament_standings';
  end if;

  -- Scorer writes on forfeited match must fail with FRF01.
  perform set_config('request.jwt.claim.sub', 'f0f00000-0000-4000-8000-000000000002', true);
  perform set_config('role', 'authenticated', true);
  begin
    perform public.append_ball_event(jsonb_build_object(
      'id', gen_random_uuid(), 'match_id', 'f0f30000-0000-4000-8000-000000000001',
      'innings', 1, 'kind', 'delivery', 'delivery_kind', 'runs', 'runs', 1, 'total_runs', 1, 'is_legal', true
    ), null);
    raise exception 'FAIL append_ball_event succeeded on forfeited match';
  exception when sqlstate 'FRF01' then
    null;
  end;

  -- Authenticated user cannot directly force status = forfeited on a live match.
  begin
    update public.matches set status = 'forfeited' where id = 'f0f30000-0000-4000-8000-000000000002';
    raise exception 'FAIL authenticated client was allowed to set status = forfeited';
  exception when sqlstate '42501' then
    null;
  end;

  -- Owner can advance tournament round when the only League fixture is forfeited.
  perform set_config('request.jwt.claim.sub', 'f0f00000-0000-4000-8000-000000000001', true);
  perform public.advance_tournament_round(
    'f0f10000-0000-4000-8000-000000000001', 0,
    array['f0f20000-0000-4000-8000-00000000000a'::uuid, 'f0f20000-0000-4000-8000-00000000000b'::uuid], 0
  );
  if not exists (
    select 1 from public.tournament_rounds
    where tournament_id = 'f0f10000-0000-4000-8000-000000000001' and round = 1 and kind = 'knockout'
  ) then
    raise exception 'FAIL advance_tournament_round did not create knockout round after forfeit';
  end if;
end $$;

rollback;
