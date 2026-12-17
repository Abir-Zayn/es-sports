-- The fewest overs a player who bowls in a tournament match should bowl, chosen by the owner. Null means no minimum.
-- The scorer warns before a choice that would leave a bowler short; it does not refuse, as a bowler can get injured.
alter table public.tournaments add column min_overs_per_bowler smallint
  constraint tournaments_min_overs_per_bowler_check check (min_overs_per_bowler between 1 and 25);
alter table public.matches add column min_overs_per_bowler smallint
  constraint matches_min_overs_per_bowler_check check (min_overs_per_bowler between 1 and overs_limit);

-- A tournament match keeps the rule it started under. A trigger, so start_tournament_fixture (which is newer in the live
-- database than in this repository) is left as it is. The overs may have been cut since, so the rule is cut to fit.
create function public.copy_min_overs_per_bowler() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  -- least() ignores nulls, so no minimum has to be left out here.
  select nullif(least(t.min_overs_per_bowler, new.overs_limit / 2), 0) into new.min_overs_per_bowler
    from public.tournaments t where t.id = new.tournament_id and t.min_overs_per_bowler is not null;
  return new;
end $$;
revoke all on function public.copy_min_overs_per_bowler() from public, anon, authenticated;
create trigger matches_copy_min_overs_per_bowler before insert on public.matches
  for each row when (new.tournament_id is not null) execute function public.copy_min_overs_per_bowler();

-- (Changed: min_overs_per_bowler is read, checked and stored; otherwise the definition from 20261117190136_tournament_groups.)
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
      'min_overs_per_bowler')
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
    teams_planned, groups_planned, ball, side_format, players_per_side, min_squad, max_squad, registration_opens, registration_deadline, min_overs_per_bowler)
  values (v_id, v_uid, btrim(t.name), btrim(t.city), btrim(t.venue), t.start_date, t.end_date, t.match_format, t.overs,
    t.competition, t.teams_planned, coalesce(t.groups_planned, 1), t.ball, t.side_format, t.players_per_side, t.min_squad, t.max_squad,
    t.registration_opens, t.registration_deadline, t.min_overs_per_bowler);
  insert into public.tournament_staff (tournament_id, user_id, role) values (v_id, v_uid, 'owner');
  return v_id;
exception when check_violation or not_null_violation or invalid_datetime_format or datetime_field_overflow
  or invalid_text_representation or numeric_value_out_of_range then
  raise exception 'Tournament details are not valid: %', sqlerrm using errcode = '22023';
end;
$function$;
