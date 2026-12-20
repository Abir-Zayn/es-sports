-- Short pitch: a six off the bat is out, and the bowler takes the wicket. Bangladeshi short-pitch cricket plays this way.
-- A friendly or Test turns it on when it is created; a tournament turns it on for all of its matches.
alter table public.tournaments add column short_pitch boolean not null default false;
alter table public.matches add column short_pitch boolean not null default false;

-- A six that is out is stored as a wicket of no runs, with this dismissal. Anything not a run out is the bowler's,
-- so every stat that counts wickets credits the bowler without change.
alter table public.ball_events drop constraint ball_events_dismissal_check;
alter table public.ball_events add constraint ball_events_dismissal_check
  check (dismissal in ('Bowled', 'Caught', 'LBW', 'Run out', 'Stumped', 'Caught & bowled', 'Hit wicket', 'Six out'));

-- A tournament match plays under its tournament's rule. A trigger, like copy_min_overs_per_bowler, so
-- start_tournament_fixture is left as it is.
create function public.copy_short_pitch() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  select t.short_pitch into new.short_pitch from public.tournaments t where t.id = new.tournament_id;
  new.short_pitch := coalesce(new.short_pitch, false);
  return new;
end $$;
revoke all on function public.copy_short_pitch() from public, anon, authenticated;
create trigger matches_copy_short_pitch before insert on public.matches
  for each row when (new.tournament_id is not null) execute function public.copy_short_pitch();

-- (Changed: short_pitch is read and stored; otherwise the definition from 20261216170000_test_matches.)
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
        'toss_decision', 'record_shots', 'team_a_id', 'team_b_id', 'match_days', 'venue', 'short_pitch')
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
      match_days, venue, short_pitch
    ) values (
      v_id, v_row.fixture_ref, v_uid, v_row.title,
      v_row.team_a_name, v_row.team_a_short, v_row.team_a_tone, v_row.team_a_image_url,
      v_row.team_b_name, v_row.team_b_short, v_row.team_b_tone, v_row.team_b_image_url,
      coalesce(v_row.overs_limit, 20), v_row.overs_per_bowler, 'scheduled', v_row.toss_winner_side, v_row.toss_decision,
      coalesce(v_row.record_shots, true), null, v_row.team_a_id, v_row.team_b_id,
      v_row.match_days, nullif(btrim(v_row.venue), ''), coalesce(v_row.short_pitch, false)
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

-- (Changed: short_pitch is read and stored; otherwise the definition from 20261216160000_tournament_min_overs_per_bowler.)
CREATE OR REPLACE FUNCTION public.create_tournament(p jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
  v_owner uuid;
  t public.tournaments;
begin
  if v_uid is null then
    raise exception 'Sign in to create a tournament' using errcode = '42501';
  end if;
  if p is null or jsonb_typeof(p) <> 'object'
    or coalesce(p ->> 'id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    raise exception 'Tournament id must be a uuid' using errcode = '22023';
  end if;
  v_id := (p ->> 'id')::uuid;
  perform pg_advisory_xact_lock(hashtextextended('create_tournament:' || v_id::text, 0));
  select owner_id into v_owner from public.tournaments where id = v_id;
  if found then
    if v_owner is distinct from v_uid then
      raise exception 'This tournament id is already used' using errcode = '23505';
    end if;
    return v_id;
  end if;
  t := jsonb_populate_record(null::public.tournaments, (
    select coalesce(jsonb_object_agg(e.key, case when e.value = '""'::jsonb then 'null'::jsonb else e.value end), '{}'::jsonb)
    from jsonb_each(p) e
    where e.key in ('name', 'city', 'venue', 'start_date', 'end_date', 'match_format', 'overs', 'competition', 'teams_planned',
      'groups_planned', 'ball', 'side_format', 'players_per_side', 'min_squad', 'max_squad', 'registration_opens', 'registration_deadline',
      'min_overs_per_bowler', 'short_pitch')
  ));
  -- One day of slack for callers whose local date is behind the server's.
  if t.start_date < current_date - 1 then
    raise exception 'Choose today or a future start date' using errcode = '22023';
  end if;
  -- Nobody bowls two overs in a row, so no bowler can bowl more than half of them.
  if t.min_overs_per_bowler > t.overs / 2 then
    raise exception 'The minimum overs per bowler cannot be more than half the overs' using errcode = '22023';
  end if;
  insert into public.tournaments (id, owner_id, name, city, venue, start_date, end_date, match_format, overs, competition,
    teams_planned, groups_planned, ball, side_format, players_per_side, min_squad, max_squad, registration_opens, registration_deadline, min_overs_per_bowler, short_pitch)
  values (v_id, v_uid, btrim(t.name), btrim(t.city), btrim(t.venue), t.start_date, t.end_date, t.match_format, t.overs,
    t.competition, t.teams_planned, coalesce(t.groups_planned, 1), t.ball, t.side_format, t.players_per_side, t.min_squad, t.max_squad,
    t.registration_opens, t.registration_deadline, t.min_overs_per_bowler, coalesce(t.short_pitch, false));
  insert into public.tournament_staff (tournament_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
exception when check_violation or not_null_violation or invalid_datetime_format or datetime_field_overflow
  or invalid_text_representation or numeric_value_out_of_range then
  raise exception 'Tournament details are not valid: %', sqlerrm using errcode = '22023';
end;
$function$;
