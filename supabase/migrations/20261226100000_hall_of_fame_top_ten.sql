-- Ten players are nominated for each Hall of Fame award instead of five. Only the limit on the last line changes.
-- Periods already stored keep their nominees, so nobody votes on a moving list.
create or replace function public.hall_rank_players(p_from date, p_to date)
returns table (scope text, place int, profile_id uuid, points numeric, average numeric, runs int, wickets int, matches int, team_name text)
language sql stable set search_path = '' as $$
  with ms as materialized (
    select m.id, m.team_a_name, m.team_b_name, m.completed_at,
      public.team_category(f.home_team_id) = 'regular' as a_counts, public.team_category(f.away_team_id) = 'regular' as b_counts
    from public.matches m
    join public.tournament_fixtures f on f.match_id = m.id and f.tournament_id = m.tournament_id and f.status = 'scheduled'
    join public.tournaments t on t.id = m.tournament_id and t.deleted_at is null
    where m.status = 'completed' and m.tournament_id is not null
      and m.completed_at >= p_from::timestamp at time zone 'Asia/Dhaka' and m.completed_at < p_to::timestamp at time zone 'Asia/Dhaka'
  ), totals as (
    select p.profile_id, count(*)::int as matches, sum(s.runs)::int as runs, sum(s.wickets)::int as wickets,
      count(*) filter (where s.batted) as innings, count(*) filter (where s.batted and not s.not_out) as outs,
      (array_agg(case p.side when 'a' then ms.team_a_name else ms.team_b_name end order by ms.completed_at desc))[1] as team_name
    from ms
    join public.match_players p on p.match_id = ms.id and (p.in_playing_xi or p.came_on)
      and case p.side when 'a' then ms.a_counts else ms.b_counts end
    join public.match_player_stats s on s.match_id = p.match_id and s.key = p.key
    where p.profile_id is not null and account_private.discoverable(p.profile_id)
    group by p.profile_id
  ), scored as (
    select x.*, case when x.innings >= 3 then x.runs::numeric / nullif(x.outs, 0) end as average from totals x
  ), placed as (
    select w.scope, s.*, s.runs + 20 * s.wickets + coalesce(s.average, 0) as points,
      row_number() over (partition by w.scope
        order by s.runs + 20 * s.wickets + coalesce(s.average, 0) desc, s.matches, pr.full_name, s.profile_id) as place
    from scored s
    join public.profiles pr on pr.id = s.profile_id
    left join public.areas a on a.id = pr.area_id
    cross join lateral (values ('country'), (a.division), (a.id::text)) w (scope)
    where s.runs + s.wickets > 0 and w.scope is not null
  )
  select p.scope, p.place::int, p.profile_id, round(p.points, 2), round(p.average, 2), p.runs, p.wickets, p.matches, p.team_name
  from placed p where p.place <= 10;
$$;
