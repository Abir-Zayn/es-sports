-- Empty teams expire: a team with no players 10 days after it was made is deleted, whether someone made it on its own
-- or inside a tournament. A team that has ever had a fixture or a match is kept, so results and tables never lose a
-- side. Its creator, and the owners of any tournament it was entered in, are told. Runs daily next to the 90-day
-- inactivity purge (purge_inactive_teams), which is unchanged.

create or replace function public.purge_empty_teams()
returns integer
language plpgsql
security definer
set search_path to ''
as $function$
declare v_count int;
begin
  with empty as (
    select t.id, t.name, t.created_by from public.teams t
    where t.created_at < now() - interval '10 days'
      and not exists (select 1 from public.team_members m where m.team_id = t.id)
      and not exists (select 1 from public.tournament_fixtures f where t.id in (f.home_team_id, f.away_team_id))
      and not exists (select 1 from public.matches m where t.id in (m.team_a_id, m.team_b_id))
    for update of t skip locked
  ), told as (
    insert into public.notifications (user_id, kind, title, message, data)
    select distinct on (who.user_id, e.id) who.user_id, 'system', 'Team removed',
           format('%s was removed because it had no players 10 days after it was made.', e.name), jsonb_build_object('team_id', e.id)
      from empty e
      join lateral (
        select e.created_by as user_id where e.created_by is not null
        union
        select s.user_id from public.tournament_teams tt
          join public.tournament_staff s on s.tournament_id = tt.tournament_id and s.role = 'owner'
         where tt.team_id = e.id
      ) who on true
    returning 1
  ), gone as (
    delete from public.teams where id in (select id from empty) returning 1
  )
  select count(*) into v_count from gone;
  return v_count;
end $function$;
revoke all on function public.purge_empty_teams() from public, anon, authenticated;

select cron.schedule('purge-empty-teams', '53 3 * * *', 'select public.purge_empty_teams()');
