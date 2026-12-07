-- A live tournament match nobody scored for 5 hours is forfeited: it ends with no winner, no result and no
-- points, and nobody can score it, undo it or reopen it again.
--
-- The 5 hours count from the last scoring activity: going live, a saved ball, an undone ball, or a handover to
-- another scorer. A friendly match is never forfeited and a match that is not live is left alone.
--
-- public.forfeit_inactive_matches(), run every 5 minutes by pg_cron, is the only writer of status 'forfeited',
-- and a forfeited match never changes status again. Scoring writes on it fail with errcode FRF01, which the app
-- shows as "This match was forfeited" and never retries.

alter table public.matches
  add column if not exists scoring_activity_at timestamptz,
  add column if not exists forfeited_at timestamptz;

alter table public.matches drop constraint if exists matches_status_check;
alter table public.matches add constraint matches_status_check
  check (status = any (array['scheduled', 'live', 'completed', 'forfeited']));

-- The sweep only reads live tournament matches, so the index covers exactly those.
create index if not exists matches_live_activity_idx on public.matches (scoring_activity_at)
  where status = 'live' and tournament_id is not null;

-- Matches already live when this migration runs start their clock from when they went live.
update public.matches set scoring_activity_at = coalesce(started_at, updated_at, now())
where status = 'live' and scoring_activity_at is null;

-- Going live is a client update rather than a function, so the countdown is started by a trigger. It also keeps
-- a forfeited match forfeited: no update, from any caller, can put it back into play.
create or replace function public.matches_track_scoring_activity() returns trigger
language plpgsql set search_path to '' as $function$
begin
  if tg_op = 'INSERT' then
    if new.status = 'live' then new.scoring_activity_at := now(); end if;
    return new;
  end if;
  if old.status = 'forfeited' and new.status is distinct from 'forfeited' then
    raise exception 'This match was forfeited' using errcode = 'FRF01';
  end if;
  if new.status = 'forfeited' and old.status is distinct from 'forfeited' and current_user = 'authenticated' then
    raise exception 'Only the system can forfeit a match' using errcode = '42501';
  end if;
  if new.status = 'live' and (old.status is distinct from 'live' or new.scoring_activity_at is null) then
    new.scoring_activity_at := now();
  end if;
  return new;
end;
$function$;

drop trigger if exists matches_track_scoring_activity on public.matches;
create trigger matches_track_scoring_activity before insert or update on public.matches
  for each row execute function public.matches_track_scoring_activity();

create or replace function public.can_score_match(p_match uuid) returns boolean
language sql stable security definer set search_path to '' as $function$
  select (select account_private.app_access()) and coalesce((
    select m.scoring_halted_at is null and m.status <> 'forfeited' and case
      when (m.fixture_ref like 'friendly-%' or m.fixture_ref like 'tournament-%')
        and exists (select from public.match_scorers s where s.match_id = m.id)
      then exists (select from public.match_scorers s where s.match_id = m.id and s.user_id = auth.uid())
      else m.created_by = auth.uid() or exists (
        select from public.match_scorers s where s.match_id = m.id and s.user_id = auth.uid()
      )
    end from public.matches m where m.id = p_match
  ), false);
$function$;

-- The forfeited refusal comes before the permission one, so a scorer who comes back to a forfeited match is
-- told what happened instead of being told they may not score. It is checked again under the lock, because the
-- match can be forfeited while a write waits for it.
create or replace function public.begin_scoring_write(p_match uuid) returns void
language plpgsql security definer set search_path to '' as $function$
begin
  if (select auth.uid()) is null then raise exception 'Sign in to score this match' using errcode = '42501'; end if;
  if p_match is not null and (select m.status = 'forfeited' from public.matches m where m.id = p_match) then
    raise exception 'This match was forfeited' using errcode = 'FRF01';
  end if;
  if p_match is null or not public.can_score_match(p_match) then
    raise exception 'You are not allowed to score this match' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('score_match:' || p_match::text, 0));
  if (select m.status = 'forfeited' from public.matches m where m.id = p_match) then
    raise exception 'This match was forfeited' using errcode = 'FRF01';
  end if;
  if not public.can_score_match(p_match) then
    raise exception 'You are not allowed to score this match' using errcode = '42501';
  end if;
end;
$function$;

create or replace function public.append_ball_event(p_row jsonb, p_expected_head uuid) returns void
language plpgsql security definer set search_path to '' as $function$
declare
  v_row public.ball_events;
  v_stored uuid;
begin
  if p_row is null or jsonb_typeof(p_row) <> 'object' or p_row ->> 'id' is null or p_row ->> 'match_id' is null then
    raise exception 'An event needs an id and a match_id' using errcode = '22023';
  end if;
  v_row := jsonb_populate_record(null::public.ball_events, (
    select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(p_row) e
    where e.key in ('id', 'match_id', 'innings', 'kind', 'striker_key', 'non_striker_key', 'bowler_key',
      'delivery_kind', 'runs', 'total_runs', 'is_legal', 'dismissal', 'out_key', 'next_batter_key',
      'fielder_key', 'angle')
  ));
  perform public.begin_scoring_write(v_row.match_id);
  select e.match_id into v_stored from public.ball_events e where e.id = v_row.id;
  if found then
    if v_stored <> v_row.match_id then
      raise exception 'This event id belongs to another match' using errcode = '23505';
    end if;
    -- Stored already: a repeat of the head is OK; one that later writes went past is another device's change.
    if (select m.score_head from public.matches m where m.id = v_row.match_id) = v_row.id then
      return;
    end if;
    raise exception 'This match was changed on another device' using errcode = 'ESC01';
  end if;
  if not public.claim_score_head(v_row.match_id, v_row.id, p_expected_head) then
    return;
  end if;
  insert into public.ball_events (
    id, match_id, innings, kind, striker_key, non_striker_key, bowler_key, delivery_kind, runs, total_runs,
    is_legal, dismissal, out_key, next_batter_key, fielder_key, angle
  ) values (
    v_row.id, v_row.match_id, v_row.innings, v_row.kind, nullif(v_row.striker_key, ''),
    nullif(v_row.non_striker_key, ''), nullif(v_row.bowler_key, ''), v_row.delivery_kind, v_row.runs,
    v_row.total_runs, v_row.is_legal, v_row.dismissal, nullif(v_row.out_key, ''),
    nullif(v_row.next_batter_key, ''), nullif(v_row.fielder_key, ''), v_row.angle
  );
  update public.matches set score_head = v_row.id, scoring_activity_at = now() where id = v_row.match_id;
end;
$function$;

create or replace function public.void_ball_events_from(p_match uuid, p_event uuid, p_op uuid, p_expected_head uuid)
returns void
language plpgsql security definer set search_path to '' as $function$
declare v_seq bigint;
begin
  perform public.begin_scoring_write(p_match);
  if not public.claim_score_head(p_match, p_op, p_expected_head) then
    return;
  end if;
  select e.seq into v_seq from public.ball_events e where e.id = p_event and e.match_id = p_match;
  if v_seq is null then
    raise exception 'This event is not in this match' using errcode = 'P0002';
  end if;
  update public.ball_events set voided_at = now()
  where match_id = p_match and seq >= v_seq and voided_at is null;
  update public.matches set score_head = p_op, scoring_activity_at = now() where id = p_match;
end;
$function$;

create or replace function public.offer_scorer_handover(p_match uuid, p_to uuid) returns uuid
language plpgsql security definer set search_path to '' as $function$
declare
  v_uid uuid := (select auth.uid());
  v_match public.matches;
  v_scorer uuid;
  v_id uuid;
begin
  if v_uid is null or p_match is null then raise exception 'Sign in to hand over scoring' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('score_match:' || p_match::text, 0));
  update public.scorer_handover set status = 'expired', resolved_at = now()
  where match_id = p_match and status = 'pending' and expires_at <= clock_timestamp();
  select * into v_match from public.matches where id = p_match;
  if not found or (coalesce(v_match.fixture_ref, '') not like 'friendly-%' and coalesce(v_match.fixture_ref, '') not like 'tournament-%') then
    raise exception 'You are not allowed to hand over scoring for this match' using errcode = '42501';
  end if;
  select coalesce((select s.user_id from public.match_scorers s where s.match_id = p_match limit 1), v_match.created_by)
  into v_scorer;
  if v_uid is distinct from v_scorer and v_uid is distinct from v_match.created_by then
    raise exception 'You are not allowed to hand over scoring for this match' using errcode = '42501';
  end if;
  if v_match.status = 'forfeited' then raise exception 'This match was forfeited' using errcode = 'FRF01'; end if;
  if v_match.status = 'completed' then raise exception 'This match is finished' using errcode = 'ESH05'; end if;
  if p_to is null or p_to is not distinct from v_scorer or not exists (select 1 from public.profiles p where p.id = p_to) then
    raise exception 'Choose another signed-in player to score this match' using errcode = '42501';
  end if;
  -- A creator who is not the scorer may only take scoring for themselves, and only from an idle scorer.
  if v_uid is distinct from v_scorer and p_to is distinct from v_uid then
    raise exception 'Only the creator can take over from another scorer' using errcode = '42501';
  end if;
  if v_uid is distinct from v_scorer and exists (
    select 1 from public.ball_events e where e.match_id = p_match and e.created_at > clock_timestamp() - interval '15 minutes'
  ) then
    raise exception 'The scorer was active a moment ago' using errcode = 'ESH04';
  end if;
  update public.scorer_handover set status = 'cancelled', resolved_at = now()
  where match_id = p_match and status = 'pending' and from_user is distinct from v_scorer;
  if exists (select 1 from public.scorer_handover h where h.match_id = p_match and h.status = 'pending') then
    raise exception 'Scoring is already being handed over' using errcode = 'ESH02';
  end if;
  insert into public.scorer_handover (match_id, from_user, to_user, initiated_by, status, created_at, expires_at)
  values (p_match, v_scorer, p_to, v_uid, 'pending', now(), now() + interval '15 minutes')
  returning id into v_id;
  return v_id;
end;
$function$;

create or replace function public.accept_scorer_handover(p_id uuid) returns void
language plpgsql security definer set search_path to '' as $function$
declare
  v_uid uuid := (select auth.uid());
  v_offer public.scorer_handover;
  v_match public.matches;
  v_scorer uuid;
begin
  if v_uid is null or p_id is null then raise exception 'Sign in to accept scoring' using errcode = '42501'; end if;
  select * into v_offer from public.scorer_handover where id = p_id;
  if not found then raise exception 'You are not allowed to accept this scoring request' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('score_match:' || v_offer.match_id::text, 0));
  update public.scorer_handover set status = 'expired', resolved_at = now()
  where match_id = v_offer.match_id and status = 'pending' and expires_at <= clock_timestamp();
  select * into v_offer from public.scorer_handover where id = p_id;
  if v_offer.to_user is distinct from v_uid then
    raise exception 'You are not allowed to accept this scoring request' using errcode = '42501';
  end if;
  if v_offer.status = 'accepted' then return; end if;
  -- The forfeit cancels the request, so say why instead of "no longer open".
  if exists (select 1 from public.matches m where m.id = v_offer.match_id and m.status = 'forfeited') then
    raise exception 'This match was forfeited' using errcode = 'FRF01';
  end if;
  if v_offer.status <> 'pending' then raise exception 'This scoring request is no longer open' using errcode = 'ESH01'; end if;
  select * into v_match from public.matches where id = v_offer.match_id;
  if not found or (coalesce(v_match.fixture_ref, '') not like 'friendly-%' and coalesce(v_match.fixture_ref, '') not like 'tournament-%') then
    raise exception 'You are not allowed to accept this scoring request' using errcode = '42501';
  end if;
  if v_match.status = 'forfeited' then raise exception 'This match was forfeited' using errcode = 'FRF01'; end if;
  if v_match.status = 'completed' then raise exception 'This match is finished' using errcode = 'ESH05'; end if;
  select coalesce((select s.user_id from public.match_scorers s where s.match_id = v_offer.match_id limit 1), v_match.created_by)
  into v_scorer;
  if v_scorer is distinct from v_offer.from_user then
    update public.scorer_handover set status = 'cancelled', resolved_at = now() where id = p_id;
    raise exception 'The scorer changed' using errcode = 'ESH03';
  end if;
  if v_offer.initiated_by is distinct from v_offer.from_user and exists (
    select 1 from public.ball_events e where e.match_id = v_offer.match_id and e.created_at > clock_timestamp() - interval '15 minutes'
  ) then
    raise exception 'The scorer was active a moment ago' using errcode = 'ESH04';
  end if;
  delete from public.match_scorers where match_id = v_offer.match_id;
  insert into public.match_scorers (match_id, user_id) values (v_offer.match_id, v_offer.to_user);
  update public.scorer_handover set status = 'accepted', resolved_at = now() where id = p_id;
  -- A new scorer is an update: the countdown starts again.
  update public.matches set scoring_activity_at = now() where id = v_offer.match_id;
end;
$function$;

-- Forfeits every live tournament match whose last scoring activity is older than 5 hours. A row is locked and
-- then read again under the scoring lock, so a ball saved in between keeps the match live. Pending handover
-- requests are cancelled and scoring is halted, which also stops every client update on the match.
create or replace function public.forfeit_inactive_matches() returns integer
language plpgsql security definer set search_path to '' as $function$
declare
  v_id uuid;
  v_count integer := 0;
begin
  for v_id in
    select m.id from public.matches m
    where m.status = 'live' and m.tournament_id is not null
      and coalesce(m.scoring_activity_at, m.started_at, m.updated_at) < now() - interval '5 hours'
    order by m.scoring_activity_at nulls first
    for update skip locked
  loop
    perform pg_advisory_xact_lock(hashtextextended('score_match:' || v_id::text, 0));
    if not exists (
      select 1 from public.matches m where m.id = v_id and m.status = 'live' and m.tournament_id is not null
        and coalesce(m.scoring_activity_at, m.started_at, m.updated_at) < now() - interval '5 hours'
    ) then
      continue;
    end if;
    update public.scorer_handover set status = 'cancelled', resolved_at = now()
    where match_id = v_id and status = 'pending';
    update public.matches set status = 'forfeited', forfeited_at = now(),
      scoring_halted_at = coalesce(scoring_halted_at, now())
    where id = v_id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$function$;

revoke all on function public.forfeit_inactive_matches() from public, anon, authenticated;
grant execute on function public.forfeit_inactive_matches() to service_role;

select cron.unschedule(jobid) from cron.job where jobname = 'forfeit-inactive-matches';
select cron.schedule('forfeit-inactive-matches', '*/5 * * * *', 'select public.forfeit_inactive_matches()');

-- A forfeited match is over, so it no longer holds the round, the ground or the fixture back.
create or replace function public.advance_tournament_round(p_tournament uuid, p_from integer, p_teams uuid[], p_groups integer)
returns void
language plpgsql security definer set search_path to '' as $function$
declare v_members uuid[]; v_n int; v_kind text;
begin
  if public.begin_tournament_change(p_tournament) is distinct from 'owner' then
    raise exception 'Only the tournament owner can start the next round' using errcode = '42501';
  end if;
  perform 1 from public.tournaments where id = p_tournament for update;
  if p_from is distinct from public.latest_tournament_round(p_tournament)
     or exists (select 1 from public.tournament_rounds where tournament_id = p_tournament and round = p_from and kind <> 'groups') then
    raise exception 'Only the latest group round can lead to the next' using errcode = '22023';
  end if;
  if not exists (select 1 from public.tournament_fixtures where tournament_id = p_tournament and stage = 'League' and round = p_from)
     or exists (select 1 from public.tournament_fixtures f left join public.matches m on m.id = f.match_id
                 where f.tournament_id = p_tournament and f.stage = 'League' and f.round = p_from and f.status = 'scheduled'
                   and (m.id is null or m.status not in ('completed', 'forfeited'))) then
    raise exception 'Finish every match of this round first' using errcode = 'ET017';
  end if;
  v_members := case when p_from = 0
    then array(select team_id from public.tournament_teams where tournament_id = p_tournament)
    else array(select team_id from public.tournament_round_teams where tournament_id = p_tournament and round = p_from) end;
  v_n := coalesce(cardinality(p_teams), 0);
  if v_n < 2 or v_n >= cardinality(v_members) or not (p_teams <@ v_members)
     or v_n <> (select count(distinct x) from unnest(p_teams) x) then
    raise exception 'Choose fewer teams than played this round, from this round' using errcode = '22023';
  end if;
  v_kind := case when p_groups = 0 then 'knockout' else 'groups' end;
  if v_kind = 'knockout' and v_n not in (2, 4, 8) then
    raise exception 'A knockout needs 2, 4 or 8 teams' using errcode = '22023';
  end if;
  if v_kind = 'groups' and (p_groups is null or p_groups not between 1 and 8 or v_n % p_groups <> 0 or v_n < 3 * p_groups) then
    raise exception 'The teams must split into equal groups of at least 3' using errcode = '22023';
  end if;

  insert into public.tournament_rounds (tournament_id, round, kind, groups)
  values (p_tournament, p_from + 1, v_kind, case when v_kind = 'groups' then p_groups else 1 end);
  insert into public.tournament_round_teams (tournament_id, round, team_id, group_index, slot)
  select p_tournament, p_from + 1, x.team_id,
    case when v_kind = 'groups' and p_groups = 1 then 0 end,
    case when v_kind = 'knockout' then x.i - 1 end
  from unnest(p_teams) with ordinality as x(team_id, i);
  update public.tournament_teams set eliminated_at = now()
   where tournament_id = p_tournament and eliminated_at is null and not (team_id = any (p_teams));
end $function$;

create or replace function public.confirm_knockout_winner(p_fixture uuid, p_winner uuid) returns void
language plpgsql security definer set search_path to '' as $function$
declare f public.tournament_fixtures; v_loser uuid; v_label text;
begin
  select * into f from public.tournament_fixtures where id = p_fixture;
  if not found or f.stage = 'League' then raise exception 'This knockout match could not be found' using errcode = 'P0002'; end if;
  if public.begin_tournament_change(f.tournament_id) is distinct from 'owner' then
    raise exception 'Only the tournament owner can settle a knockout match' using errcode = '42501';
  end if;
  if p_winner is null or (p_winner is distinct from f.home_team_id and p_winner is distinct from f.away_team_id)
     or f.home_team_id is null or f.away_team_id is null then
    raise exception 'The winner must be one of the two teams' using errcode = '22023';
  end if;
  -- A forfeited match has no winner on the field, so the owner still chooses who goes through.
  if f.status = 'scheduled' and not exists (select 1 from public.matches where id = f.match_id and status in ('completed', 'forfeited')) then
    raise exception 'This match has not finished' using errcode = '22023';
  end if;
  v_loser := case when p_winner = f.home_team_id then f.away_team_id else f.home_team_id end;
  v_label := 'Winner of Match ' || f.number;
  if exists (select 1 from public.tournament_fixtures where tournament_id = f.tournament_id and match_id is not null
             and v_label in (home_label, away_label)) then
    raise exception 'The next match has started' using errcode = 'ET004';
  end if;
  update public.tournament_fixtures set home_team_id = p_winner where tournament_id = f.tournament_id and home_label = v_label;
  update public.tournament_fixtures set away_team_id = p_winner where tournament_id = f.tournament_id and away_label = v_label;
  update public.tournament_teams set eliminated_at = case when team_id = v_loser then coalesce(eliminated_at, now()) end
   where tournament_id = f.tournament_id and team_id in (p_winner, v_loser);
end $function$;

create or replace function public.reschedule_tournament_fixture(p_fixture uuid, p_date date, p_start_min integer)
returns void
language plpgsql security definer set search_path to '' as $function$
declare f public.tournament_fixtures; v_problem text;
begin
  select * into f from public.tournament_fixtures where id = p_fixture;
  if not found then raise exception 'This match could not be found' using errcode = 'P0002'; end if;
  perform public.require_tournament_owner(f.tournament_id);
  select * into f from public.tournament_fixtures where id = p_fixture for update;
  if f.match_id is not null and exists (select 1 from public.matches m where m.id = f.match_id and m.status in ('completed', 'forfeited')) then
    raise exception 'This match is over' using errcode = 'ET004';
  end if;
  if f.status <> 'scheduled' then raise exception 'A cancelled match cannot be moved' using errcode = '22023'; end if;
  if p_date is null or p_start_min is null or p_start_min not between 0 and 1439 then
    raise exception 'Choose a day and a start time' using errcode = '22023';
  end if;
  if f.match_date = p_date and f.start_min = p_start_min then return; end if;

  update public.tournament_fixtures set match_date = p_date, start_min = p_start_min where id = p_fixture;
  v_problem := public.tournament_schedule_problem(f.tournament_id);
  if v_problem is not null then raise exception '%', v_problem using errcode = 'ET006'; end if;
  perform public.notify_fixture_teams(p_fixture, 'Match moved',
    format('Match %s is now on %s at %s.', f.number, to_char(p_date, 'Dy DD Mon'),
      to_char(time '00:00' + make_interval(mins => p_start_min), 'FMHH12:MI AM')), 'fixture_moved');
end $function$;

create or replace function public.tournament_schedule_problem(p_tournament uuid) returns text
language plpgsql stable security definer set search_path to '' as $function$
declare t public.tournaments; v_slot int;
begin
  select * into t from public.tournaments where id = p_tournament;
  v_slot := public.fixture_slot_minutes_for_overs(t.overs);
  if exists (select 1 from public.tournament_fixtures f where f.tournament_id = p_tournament and f.status = 'scheduled'
             and (f.match_date not between t.start_date and t.end_date or f.start_min + v_slot > 23 * 60)) then
    return 'Every match must be on a tournament day and finish by 11:00 PM';
  end if;
  -- Cancelled fixtures are history: their team may have left since, so only scheduled ones are checked.
  -- A side needs a team, a placeholder, or both: confirm_knockout_winner fills the team in and keeps the
  -- "Winner of Match N" label, which it uses to find the slot again.
  if exists (select 1 from public.tournament_fixtures f where f.tournament_id = p_tournament and f.status = 'scheduled'
             and ((f.home_team_id is null and f.home_label is null) or (f.away_team_id is null and f.away_label is null))) then
    return 'Each side is a team or a placeholder';
  end if;
  if exists (select 1 from public.tournament_fixtures f where f.tournament_id = p_tournament and f.status = 'scheduled'
             and not exists (select 1 from public.tournament_teams tt where tt.tournament_id = p_tournament and tt.team_id = f.home_team_id)
             and f.home_team_id is not null)
     or exists (select 1 from public.tournament_fixtures f where f.tournament_id = p_tournament and f.status = 'scheduled'
             and not exists (select 1 from public.tournament_teams tt where tt.tournament_id = p_tournament and tt.team_id = f.away_team_id)
             and f.away_team_id is not null) then
    return 'Every team in the schedule must be entered in the tournament';
  end if;
  -- A match that is over, by a result or by forfeit, has left the ground, so it cannot clash with a match
  -- moved next to it.
  if exists (select 1 from public.tournament_fixtures a join public.tournament_fixtures b
               on b.tournament_id = a.tournament_id and b.match_date = a.match_date and b.id > a.id
             where a.tournament_id = p_tournament and a.status = 'scheduled' and b.status = 'scheduled'
               and abs(a.start_min - b.start_min) < v_slot
               and not exists (select 1 from public.matches m where m.id in (a.match_id, b.match_id)
                                and m.status in ('completed', 'forfeited'))) then
    return 'Two matches are on the ground at the same time';
  end if;
  if exists (
    select 1
    from (
      select f.match_date, team_id
      from public.tournament_fixtures f
      cross join lateral unnest(array_remove(array[f.home_team_id, f.away_team_id], null)) as team_id
      where f.tournament_id = p_tournament and f.status = 'scheduled'
      group by f.match_date, team_id
      having count(*) > 3
    ) over_limit
  ) then
    return 'A team plays more than 3 matches on the same day';
  end if;
  return null;
end $function$;
