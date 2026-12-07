-- Several matches at the same time. The owner says how many grounds the tournament has; the schedule check then
-- lets that many matches overlap (it used to allow one). Matches a day stay 1 to 4 time slots, each holding one
-- match per ground, so slots_per_day keeps its meaning and limit. Defaults to 1, which behaves as before.
alter table public.tournaments add column schedule_grounds smallint not null default 1 check (schedule_grounds between 1 and 10);

-- A fixture that has not left the ground: it has no match yet, or its match is not completed or forfeited.
create or replace function public.fixture_on_ground(p_fixture uuid) returns boolean
language sql stable security definer set search_path to '' as $$
  select not exists (select 1 from public.tournament_fixtures f join public.matches m on m.id = f.match_id
                      where f.id = p_fixture and m.status in ('completed', 'forfeited'))
$$;

create or replace function public.set_schedule_grounds(p_tournament uuid, p_grounds int) returns void
language plpgsql security definer set search_path to '' as $$
begin
  perform public.require_tournament_owner(p_tournament);
  if p_grounds is null or p_grounds not between 1 and 10 then
    raise exception 'Pick 1 to 10 matches at the same time' using errcode = '22023';
  end if;
  update public.tournaments set schedule_grounds = p_grounds where id = p_tournament;
end $$;
revoke all on function public.set_schedule_grounds(uuid, int) from public, anon;
grant execute on function public.set_schedule_grounds(uuid, int) to authenticated;
revoke all on function public.fixture_on_ground(uuid) from public, anon;
grant execute on function public.fixture_on_ground(uuid) to authenticated;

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
  -- Up to schedule_grounds matches may be on the ground at once. A match that is over, by a result or by
  -- forfeit, has left the ground. A team is never in two matches at the same time.
  if exists (
    select 1 from public.tournament_fixtures a
    where a.tournament_id = p_tournament and a.status = 'scheduled' and public.fixture_on_ground(a.id)
      and (select count(*) from public.tournament_fixtures b
           where b.tournament_id = p_tournament and b.status = 'scheduled' and b.match_date = a.match_date
             and b.start_min >= a.start_min and b.start_min < a.start_min + v_slot and public.fixture_on_ground(b.id)) > t.schedule_grounds
  ) then
    return 'Two matches are on the ground at the same time';
  end if;
  if exists (
    select 1 from public.tournament_fixtures a join public.tournament_fixtures b
      on b.tournament_id = a.tournament_id and b.match_date = a.match_date and b.id > a.id
    where a.tournament_id = p_tournament and a.status = 'scheduled' and b.status = 'scheduled'
      and abs(a.start_min - b.start_min) < v_slot and public.fixture_on_ground(a.id) and public.fixture_on_ground(b.id)
      and (a.home_team_id in (b.home_team_id, b.away_team_id) or a.away_team_id in (b.home_team_id, b.away_team_id))
  ) then
    return 'A team is in two matches at the same time';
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
