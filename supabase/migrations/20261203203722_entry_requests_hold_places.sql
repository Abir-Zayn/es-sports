-- A waiting entry request holds its place against every way of entering a team (add, create, demo seed, request,
-- accept), so accepting it can never fail because staff filled the tournament in the meantime. The team's own request
-- is not counted against it. Otherwise the live definition of link_tournament_team.

create or replace function public.link_tournament_team(p_tournament uuid, p_team uuid, p_team_role text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare v_busy text;
begin
  if exists (select 1 from public.tournament_teams where tournament_id = p_tournament and team_id = p_team) then
    return;
  end if;
  if p_team_role is null or p_team_role not in ('owner', 'admin') then
    raise exception 'Only the team owner or an admin can enter this team' using errcode = '42501';
  end if;
  v_busy := public.team_busy_reason(p_team, p_tournament);
  if v_busy is not null then raise exception '%', v_busy using errcode = 'ET023'; end if;
  if (select count(*) from public.tournament_teams where tournament_id = p_tournament)
     + (select count(*) from public.invitations where kind = 'team_entry' and tournament_id = p_tournament
         and status = 'pending' and expires_at > now() and team_id is distinct from p_team)
    >= (select teams_planned from public.tournaments where id = p_tournament) then
    raise exception 'This tournament is full' using errcode = 'ET001';
  end if;
  insert into public.tournament_teams (tournament_id, team_id, added_by) values (p_tournament, p_team, (select auth.uid()));
end;
$function$;
