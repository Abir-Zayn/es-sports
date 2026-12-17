-- Test matches: a friendly played over 1 to 4 days, with up to two innings a side.
-- `match_days` marks a Test; `overs_limit` is then the overs bowled each day instead of each innings.
alter table public.matches
  add column match_days smallint constraint matches_match_days_check check (match_days between 1 and 4),
  add column venue text constraint matches_venue_check check (char_length(venue) between 1 and 80);

alter table public.matches
  drop constraint matches_overs_limit_check,
  add constraint matches_overs_limit_check check (overs_limit between 1 and case when match_days is null then 50 else 100 end),
  -- Won by an innings and some runs, or drawn when time runs out. Only a Test can end these ways.
  drop constraint matches_result_type_check,
  add constraint matches_result_type_check check (
    result_type in ('runs', 'wickets', 'tie') or (result_type in ('innings', 'draw') and match_days is not null)),
  drop constraint matches_winner_matches_result,
  add constraint matches_winner_matches_result check (
    coalesce(result_type in ('runs', 'wickets', 'innings'), false) = (winner_side is not null)),
  drop constraint matches_margin_matches_result,
  add constraint matches_margin_matches_result check (
    coalesce(result_type in ('runs', 'wickets', 'innings'), false) = (result_margin is not null));

-- Two more kinds of event: the batting side declares, or the day's play ends early. Neither names a player.
alter table public.ball_events
  drop constraint ball_events_innings_check,
  add constraint ball_events_innings_check check (innings between 1 and 4),
  drop constraint ball_events_kind_check,
  add constraint ball_events_kind_check check (kind in ('innings_start', 'delivery', 'bowler', 'swap_ends', 'declare', 'stumps')),
  drop constraint ball_events_shape,
  add constraint ball_events_shape check (
    (kind = 'innings_start' and striker_key is not null and non_striker_key is not null and bowler_key is not null and delivery_kind is null)
    or (kind = 'delivery' and delivery_kind is not null and striker_key is not null and non_striker_key is not null
      and bowler_key is not null and runs is not null and total_runs is not null and is_legal is not null)
    or (kind = 'bowler' and bowler_key is not null and delivery_kind is null)
    or (kind in ('swap_ends', 'declare', 'stumps') and delivery_kind is null));

-- (Changed: match_days and venue are read and stored, and a Test needs 4 to 10 playing a side; otherwise the
-- definition from 20261216130000_friendly_overs_per_bowler.)
create or replace function public.create_friendly_match(p_match jsonb, p_players jsonb, p_scorer uuid default null::uuid)
returns uuid
language plpgsql
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_row public.matches;
  v_existing public.matches;
  v_player jsonb;
  v_team uuid;
  v_busy text;
  v_playing int;
begin
  if v_uid is null then
    raise exception 'Sign in to create a friendly match' using errcode = '42501';
  end if;
  if p_match is null or jsonb_typeof(p_match) <> 'object' then
    raise exception 'Match details must be a JSON object' using errcode = '22023';
  end if;
  if coalesce(p_match ->> 'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'Match id must be a uuid' using errcode = '22023';
  end if;
  v_id := (p_match ->> 'id')::uuid;

  -- One call per match id at a time. Released when the transaction ends.
  perform pg_advisory_xact_lock(hashtextextended('create_friendly_match:' || v_id::text, 0));

  select * into v_existing from public.matches where id = v_id;
  if found then
    if v_existing.created_by is distinct from v_uid then
      raise exception 'This match id belongs to another account' using errcode = '42501';
    end if;
    if coalesce(v_existing.fixture_ref, '') not like 'friendly-%' then
      raise exception 'This match id belongs to a match that is not a friendly' using errcode = '22023';
    end if;
    -- Already complete: a repeat call or a retry after a lost reply. The payload is not looked at.
    if exists (select 1 from public.match_players where match_id = v_id) then
      return v_id;
    end if;
    -- A partial match from the old three-request flow can be completed only before scoring starts.
    if v_existing.status <> 'scheduled' then
      raise exception 'This match has no squads and has already started' using errcode = '55000';
    end if;
  end if;

  -- From here on the match is new or partial, so the payload must be valid.
  if v_existing.id is null and coalesce(p_match ->> 'fixture_ref', '') not like 'friendly-%' then
    raise exception 'A friendly match needs a fixture_ref that starts with friendly-' using errcode = '22023';
  end if;
  if p_players is null or jsonb_typeof(p_players) <> 'array' or jsonb_array_length(p_players) = 0 then
    raise exception 'A friendly match needs at least one player' using errcode = '22023';
  end if;
  for v_player in select value from jsonb_array_elements(p_players) loop
    if jsonb_typeof(v_player) <> 'object'
      or coalesce(v_player ->> 'key', '') = ''
      or coalesce(v_player ->> 'name', '') = ''
      or coalesce(v_player ->> 'side', '') not in ('a', 'b')
      or jsonb_typeof(v_player -> 'sort_order') is distinct from 'number' then
      raise exception 'Each player needs key, side (a or b), name and sort_order' using errcode = '22023';
    end if;
  end loop;
  -- The scorer is nobody, the creator, or an account in the squads.
  if p_scorer is not null and p_scorer <> v_uid and not exists (
    select 1 from jsonb_array_elements(p_players) p where lower(p.value ->> 'profile_id') = p_scorer::text
  ) then
    raise exception 'The scorer must be the creator or a player in the squads' using errcode = '22023';
  end if;
  -- New: an existing team on either side must be one the creator runs, registered, and not busy elsewhere.
  if v_existing.id is null then
    if nullif(p_match ->> 'team_a_id', '') is not null and nullif(p_match ->> 'team_a_id', '') = nullif(p_match ->> 'team_b_id', '') then
      raise exception 'A team cannot play itself' using errcode = '22023';
    end if;
    for v_team in select nullif(p_match ->> k, '')::uuid from unnest(array['team_a_id', 'team_b_id']) k loop
      continue when v_team is null;
      -- Read directly: this function runs as the caller, who may not call team_member_role (and it raises for non-members).
      if not exists (select 1 from public.team_members where team_id = v_team and profile_id = v_uid and role in ('owner', 'admin'))
        and not exists (select 1 from public.teams where id = v_team and created_by = v_uid and public.team_category(id) = 'zoned') then
        raise exception 'Only the team owner, an admin, or the creator of a zoned team can bring this team to a friendly' using errcode = '42501';
      end if;
      v_busy := public.team_busy_reason(v_team);
      if v_busy is not null then raise exception '%', v_busy using errcode = 'ET023'; end if;
    end loop;
  end if;

  if v_existing.id is null then
    -- Only the setup columns are read. Any other key, valid or not, is ignored.
    v_row := jsonb_populate_record(null::public.matches, (
      select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(p_match) e
      where e.key in ('fixture_ref', 'title', 'team_a_name', 'team_a_short', 'team_a_tone', 'team_a_image_url',
        'team_b_name', 'team_b_short', 'team_b_tone', 'team_b_image_url', 'overs_limit', 'overs_per_bowler', 'toss_winner_side',
        'toss_decision', 'record_shots', 'team_a_id', 'team_b_id', 'match_days', 'venue')
    ));
    -- A Test is played by 4 to 10 a side; the rest of a squad is its bench.
    if v_row.match_days is not null then
      for v_playing in select count(p.value) filter (where (p.value ->> 'in_playing_xi')::boolean)
        from unnest(array['a', 'b']) s(side) left join jsonb_array_elements(p_players) p on p.value ->> 'side' = s.side
        group by s.side loop
        if v_playing not between 4 and 10 then
          raise exception 'A Test match needs 4 to 10 playing on each side' using errcode = '22023';
        end if;
      end loop;
    end if;
    insert into public.matches (
      id, fixture_ref, created_by, title,
      team_a_name, team_a_short, team_a_tone, team_a_image_url,
      team_b_name, team_b_short, team_b_tone, team_b_image_url,
      overs_limit, overs_per_bowler, status, toss_winner_side, toss_decision, record_shots, started_at, team_a_id, team_b_id,
      match_days, venue
    ) values (
      v_id, v_row.fixture_ref, v_uid, v_row.title,
      v_row.team_a_name, v_row.team_a_short, v_row.team_a_tone, v_row.team_a_image_url,
      v_row.team_b_name, v_row.team_b_short, v_row.team_b_tone, v_row.team_b_image_url,
      coalesce(v_row.overs_limit, 20), v_row.overs_per_bowler, 'scheduled', v_row.toss_winner_side, v_row.toss_decision,
      coalesce(v_row.record_shots, true), null, v_row.team_a_id, v_row.team_b_id,
      v_row.match_days, nullif(btrim(v_row.venue), '')
    )
    on conflict (id) do nothing;
    -- A writer that skips this function (an older app build) took the id between the check and the insert.
    -- Retrying the call then takes the existing-match path above.
    if not found then
      raise exception 'This match was saved at the same time by another request; try again' using errcode = '40001';
    end if;
  end if;

  insert into public.match_players (match_id, key, side, name, role, in_playing_xi, sort_order, profile_id)
  select v_id, p.value ->> 'key', p.value ->> 'side', p.value ->> 'name', p.value ->> 'role',
    coalesce((p.value ->> 'in_playing_xi')::boolean, false), (p.value ->> 'sort_order')::smallint,
    nullif(p.value ->> 'profile_id', '')::uuid
  from jsonb_array_elements(p_players) p;

  if p_scorer is not null then
    insert into public.match_scorers (match_id, user_id) values (v_id, p_scorer)
    on conflict (match_id, user_id) do nothing;
  end if;

  return v_id;
end;
$function$;

-- One row here is one innings in a player's career, so a Test, which adds up two, stays out.
-- (Changed: only the last condition; otherwise the definition from 20261203211252_account_lifecycle_purge.)
create or replace view public.player_match_figures with (security_invoker = true) as
with deliveries as (
  select e.*
  from public.ball_events e
  join public.matches m on m.id = e.match_id
  where m.status = 'completed' and e.voided_at is null and e.kind = 'delivery'
),
batting as (
  select match_id, striker_key as key,
    sum(case when delivery_kind in ('runs', 'no-ball', 'wicket') then runs else 0 end) as runs,
    count(*) filter (where delivery_kind <> 'wide') as balls_faced,
    count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 4) as fours,
    count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 6) as sixes
  from deliveries
  group by match_id, striker_key
),
at_crease as (
  select match_id, striker_key as key from deliveries
  union
  select match_id, non_striker_key from deliveries
),
dismissals as (
  select match_id, out_key as key, count(*) as outs
  from deliveries
  where delivery_kind = 'wicket' and out_key is not null
  group by match_id, out_key
),
bowling as (
  select match_id, bowler_key as key,
    count(*) filter (where is_legal) as balls_bowled,
    sum(case when delivery_kind in ('bye', 'leg-bye') then 0 else total_runs end) as runs_conceded,
    count(*) filter (where delivery_kind = 'wicket' and dismissal <> 'Run out') as wickets
  from deliveries
  group by match_id, bowler_key
)
select
  coalesce(p.profile_id, p.anonymous_player_id) as profile_id,
  p.match_id,
  p.key,
  m.completed_at,
  exists (select 1 from at_crease c where c.match_id = p.match_id and c.key = p.key) as batted,
  coalesce(b.runs, 0)::integer as runs,
  coalesce(b.balls_faced, 0)::integer as balls_faced,
  coalesce(b.fours, 0)::integer as fours,
  coalesce(b.sixes, 0)::integer as sixes,
  coalesce(d.outs, 0) = 0 as not_out,
  coalesce(w.balls_bowled, 0)::integer as balls_bowled,
  coalesce(w.runs_conceded, 0)::integer as runs_conceded,
  coalesce(w.wickets, 0)::integer as wickets
from public.match_players p
join public.matches m on m.id = p.match_id and m.status = 'completed'
left join batting b on b.match_id = p.match_id and b.key = p.key
left join dismissals d on d.match_id = p.match_id and d.key = p.key
left join bowling w on w.match_id = p.match_id and w.key = p.key
where coalesce(p.profile_id, p.anonymous_player_id) is not null and p.in_playing_xi
  and m.match_days is null;
