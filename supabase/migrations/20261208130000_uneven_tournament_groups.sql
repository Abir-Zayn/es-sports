-- Allow uneven tournament groups (at least 2 teams per group) and let the owner move a team between groups
-- before matches start.
-- * `tournaments_teams_planned_check`: removes the `teams_planned % groups_planned = 0` requirement and lowers
--   the minimum per group from 3 to 2.
-- * `move_tournament_round_team`: moves one drawn team to another group in the latest group round, keeping at
--   least 2 teams in every group and clamping `advance` if the smallest group shrinks below it.
-- * `advance_tournament_round`: allows uneven groups of at least 2 teams in later group rounds too.

alter table public.tournaments drop constraint if exists tournaments_teams_planned_check;
alter table public.tournaments add constraint tournaments_teams_planned_check check (
  teams_planned between 4 and 48
  and (groups_planned = 1 or teams_planned >= 2 * groups_planned));

create or replace function public.move_tournament_round_team(
  p_tournament uuid,
  p_round int,
  p_team uuid,
  p_group int
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_groups int;
  v_cur smallint;
  v_count int;
  v_min_group int;
begin
  v_groups := public.begin_round_change(p_tournament, p_round);
  if p_group is null or p_group not between 0 and v_groups - 1 then
    raise exception 'Choose a group in this round' using errcode = '22023';
  end if;

  if p_round = 0 then
    select group_index into v_cur from public.tournament_teams where tournament_id = p_tournament and team_id = p_team;
  else
    select group_index into v_cur from public.tournament_round_teams where tournament_id = p_tournament and round = p_round and team_id = p_team;
  end if;
  if v_cur is null then
    raise exception 'Team must be in a drawn group' using errcode = 'P0002';
  end if;
  if v_cur = p_group then
    raise exception 'Pick a different group' using errcode = '22023';
  end if;

  if p_round = 0 then
    select count(*) into v_count from public.tournament_teams where tournament_id = p_tournament and group_index = v_cur;
  else
    select count(*) into v_count from public.tournament_round_teams where tournament_id = p_tournament and round = p_round and group_index = v_cur;
  end if;
  if v_count <= 2 then
    raise exception 'Each group must keep at least 2 teams' using errcode = '22023';
  end if;

  if p_round = 0 then
    update public.tournament_teams set group_index = p_group where tournament_id = p_tournament and team_id = p_team;
    select min(c) into v_min_group
      from (select count(*) as c from public.tournament_teams where tournament_id = p_tournament group by group_index) s;
    update public.tournaments
       set advance_per_group = least(advance_per_group, greatest(1, v_min_group - 1))
     where id = p_tournament and advance_per_group is not null and advance_per_group > greatest(1, v_min_group - 1);
  else
    update public.tournament_round_teams set group_index = p_group
     where tournament_id = p_tournament and round = p_round and team_id = p_team;
    select min(c) into v_min_group
      from (select count(*) as c from public.tournament_round_teams where tournament_id = p_tournament and round = p_round group by group_index) s;
    update public.tournament_rounds
       set advance = least(advance, greatest(1, v_min_group - 1))
     where tournament_id = p_tournament and round = p_round and advance is not null and advance > greatest(1, v_min_group - 1);
  end if;
end $$;
revoke all on function public.move_tournament_round_team(uuid, int, uuid, int) from public, anon;
grant execute on function public.move_tournament_round_team(uuid, int, uuid, int) to authenticated;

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
  if v_kind = 'groups' and (p_groups is null or p_groups not between 1 and 8 or v_n < 2 * p_groups) then
    raise exception 'Each group needs at least 2 teams' using errcode = '22023';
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
revoke all on function public.advance_tournament_round(uuid, int, uuid[], int) from public, anon;
grant execute on function public.advance_tournament_round(uuid, int, uuid[], int) to authenticated;
