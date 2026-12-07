-- Lets the owner change how many groups the latest group round has (2 to 8, at least 2 teams per group),
-- then redraws the groups at random so the new count takes effect straight away.
-- Same preconditions as a redraw: owner only, latest round, no match started (checked by begin_round_change).
create or replace function public.set_tournament_round_groups(p_tournament uuid, p_round int, p_groups int, p_advance int)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_size int;
begin
  perform public.begin_round_change(p_tournament, p_round);
  v_size := case when p_round = 0 then (select teams_planned from public.tournaments where id = p_tournament)
    else (select count(*) from public.tournament_round_teams where tournament_id = p_tournament and round = p_round) end;
  if p_groups is null or p_groups not between 2 and 8 or v_size < 2 * p_groups then
    raise exception 'Each group needs at least 2 teams' using errcode = '22023';
  end if;
  if p_round = 0 then
    update public.tournaments set groups_planned = p_groups where id = p_tournament;
  else
    update public.tournament_rounds set groups = p_groups where tournament_id = p_tournament and round = p_round;
  end if;
  perform public.draw_tournament_round(p_tournament, p_round, p_advance);
end $$;
revoke all on function public.set_tournament_round_groups(uuid, int, int, int) from public, anon;
grant execute on function public.set_tournament_round_groups(uuid, int, int, int) to authenticated;
