-- Renames a team from a tournament's Teams & staff screen. The team's own owner or admin may always rename it;
-- tournament staff may rename only a team with no owner (zoned), since a team with an owner decides for itself.
-- Unfinished tournament matches pick up the new name, as update_tournament_team_images does for the logo.

create or replace function public.rename_tournament_team(p_tournament uuid, p_team uuid, p_name text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_uid uuid := (select auth.uid());
  v_staff text;
  v_name text := btrim(coalesce(p_name, ''));
  v_member text;
  v_has_owner boolean;
begin
  v_staff := public.begin_tournament_change(p_tournament);
  perform public.begin_team_change(p_team);
  if not exists (select 1 from public.tournament_teams where tournament_id = p_tournament and team_id = p_team) then
    raise exception 'This team is not in the tournament' using errcode = 'P0002';
  end if;
  select role into v_member from public.team_members where team_id = p_team and profile_id = v_uid;
  v_has_owner := exists (select 1 from public.team_members where team_id = p_team and role = 'owner');
  if not coalesce(v_member in ('owner', 'admin') or (v_staff in ('owner', 'moderator') and not v_has_owner), false) then
    raise exception 'Only the team owner can rename this team' using errcode = '42501';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 40 then
    raise exception 'Team names are 2 to 40 characters' using errcode = '22023';
  end if;
  update public.teams set name = v_name where id = p_team and name is distinct from v_name;
  update public.matches m
     set team_a_name = case when f.home_team_id = p_team then v_name else m.team_a_name end,
         team_b_name = case when f.away_team_id = p_team then v_name else m.team_b_name end
    from public.tournament_fixtures f
   where f.match_id = m.id and f.tournament_id = p_tournament and m.status <> 'completed'
     and (f.home_team_id = p_team or f.away_team_id = p_team);
end;
$function$;
revoke all on function public.rename_tournament_team(uuid, uuid, text) from public, anon;
grant execute on function public.rename_tournament_team(uuid, uuid, text) to authenticated;
