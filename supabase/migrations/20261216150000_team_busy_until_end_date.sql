-- A team is held by a tournament only until that tournament's end date. Before, one the owner never closed held its
-- teams forever, though Home already stops showing it after the end date. The reasons are also shorter, and name the
-- tournament. (Changed: the end_date check and the texts; otherwise the live definition.)
create or replace function public.team_busy_reason(p_team uuid, p_tournament uuid default null)
returns text
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce(
    (select 'Still a draft. Register it with 4 players first.' from public.teams where id = p_team and registered_at is null),
    (select 'Playing in ' || t.name from public.tournament_teams tt join public.tournaments t on t.id = tt.tournament_id
      where tt.team_id = p_team and t.closed_at is null and t.deleted_at is null and t.end_date >= current_date
        and t.id is distinct from p_tournament
      order by t.start_date, t.id limit 1),
    (select 'Playing a friendly match' from public.matches m where p_team in (m.team_a_id, m.team_b_id)
      and m.tournament_id is null and m.status <> 'completed' limit 1))
$function$;
