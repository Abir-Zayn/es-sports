-- Live scores, upcoming matches and results for visitors without an account.
--
-- * Signed-out visitors still cannot read matches, teams or profiles. They call this function, which returns only what a scoreboard
--   shows: the tournament, both teams, the score, the time and the result. No player, profile, creator or venue, and for a
--   friendly no title or picture either, since people type and upload those themselves.
-- * A tournament match keeps its running score on its row. A friendly only gets one at the end, so while it is live its
--   score is added up from its balls, by the rules of `refresh_tournament_match_totals`.
-- * A live match nobody has scored for a day (two for a Test) was left unfinished and is not live any more.
-- * Upcoming matches are the published fixtures that have not started, and any match saved for later.

create function public.public_matches(p_list text)
returns table (
  id uuid, tournament_name text, status text, scheduled_at timestamptz, started_at timestamptz, completed_at timestamptz,
  created_at timestamptz, overs_limit int, match_days int, toss_winner_side text, toss_decision text,
  team_a_name text, team_a_short text, team_a_tone text, team_a_image_url text, team_a_runs int, team_a_wickets int, team_a_balls int,
  team_b_name text, team_b_short text, team_b_tone text, team_b_image_url text, team_b_runs int, team_b_wickets int, team_b_balls int,
  winner_side text, result_summary text
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  if p_list = 'live' then
    return query
    with live as (
      select m.*, t.name as t_name from public.matches m left join public.tournaments t on t.id = m.tournament_id
      where m.status = 'live' and t.deleted_at is null
        and greatest(m.scoring_activity_at, m.started_at)
          > now() - case when m.match_days is null then interval '1 day' else interval '2 days' end
      order by m.started_at desc nulls last limit 20
    ), innings as (
      select distinct on (e.match_id, e.innings) e.match_id, e.innings, p.side
      from live l join public.ball_events e on e.match_id = l.id
        join public.match_players p on p.match_id = e.match_id and p.key = e.striker_key
      where l.tournament_id is null and e.kind = 'innings_start' and e.voided_at is null
      order by e.match_id, e.innings, e.seq
    ), totals as (
      select i.match_id, i.side, coalesce(sum(e.total_runs), 0)::int as runs,
        count(*) filter (where e.out_key is not null)::int as wickets, count(*) filter (where e.is_legal)::int as balls
      from innings i left join public.ball_events e
        on e.match_id = i.match_id and e.innings = i.innings and e.voided_at is null and e.kind = 'delivery'
      group by i.match_id, i.side
    )
    select l.id, l.t_name, l.status, l.scheduled_at, l.started_at, l.completed_at, l.created_at, l.overs_limit::int, l.match_days::int,
      l.toss_winner_side, l.toss_decision,
      l.team_a_name, l.team_a_short, l.team_a_tone, case when l.tournament_id is not null then l.team_a_image_url end,
      coalesce(a.runs, l.team_a_runs), coalesce(a.wickets, l.team_a_wickets), coalesce(a.balls, l.team_a_balls),
      l.team_b_name, l.team_b_short, l.team_b_tone, case when l.tournament_id is not null then l.team_b_image_url end,
      coalesce(b.runs, l.team_b_runs), coalesce(b.wickets, l.team_b_wickets), coalesce(b.balls, l.team_b_balls),
      null::text, null::text
    from live l
      left join totals a on a.match_id = l.id and a.side = 'a'
      left join totals b on b.match_id = l.id and b.side = 'b'
    order by l.started_at desc nulls last;

  elsif p_list = 'upcoming' then
    return query
    select * from (
      select f.id, t.name, 'scheduled'::text,
        (f.match_date + make_interval(mins => f.start_min::int)) at time zone 'Asia/Dhaka' as starts, null::timestamptz, null::timestamptz,
        f.created_at, t.overs::int, null::int, null::text, null::text,
        coalesce(h.name, f.home_label, 'TBD'), coalesce(h.short_name, 'TBD'), coalesce(h.tone, 'blue'), h.logo_url, null::int, null::int, null::int,
        coalesce(w.name, f.away_label, 'TBD'), coalesce(w.short_name, 'TBD'), coalesce(w.tone, 'yellow'), w.logo_url, null::int, null::int, null::int,
        null::text, null::text
      from public.tournament_fixtures f join public.tournaments t on t.id = f.tournament_id
        left join public.teams h on h.id = f.home_team_id left join public.teams w on w.id = f.away_team_id
      where f.match_id is null and f.status = 'scheduled' and t.deleted_at is null and t.closed_at is null
        and t.schedule_published_at is not null
      union all
      select m.id, t.name, m.status, m.scheduled_at, null, null, m.created_at, m.overs_limit::int, m.match_days::int, null, null,
        m.team_a_name, m.team_a_short, m.team_a_tone, case when m.tournament_id is not null then m.team_a_image_url end, null, null, null,
        m.team_b_name, m.team_b_short, m.team_b_tone, case when m.tournament_id is not null then m.team_b_image_url end, null, null, null,
        null, null
      from public.matches m left join public.tournaments t on t.id = m.tournament_id
      where m.status = 'scheduled' and t.deleted_at is null
    ) u
    -- A late start stays listed for a few hours.
    where u.starts > now() - interval '3 hours'
    order by u.starts limit 30;

  elsif p_list = 'previous' then
    return query
    select m.id, t.name, m.status, m.scheduled_at, m.started_at, coalesce(m.completed_at, m.forfeited_at), m.created_at,
      m.overs_limit::int, m.match_days::int, m.toss_winner_side, m.toss_decision,
      m.team_a_name, m.team_a_short, m.team_a_tone, case when m.tournament_id is not null then m.team_a_image_url end,
      m.team_a_runs::int, m.team_a_wickets::int, m.team_a_balls::int,
      m.team_b_name, m.team_b_short, m.team_b_tone, case when m.tournament_id is not null then m.team_b_image_url end,
      m.team_b_runs::int, m.team_b_wickets::int, m.team_b_balls::int, m.winner_side, m.result_summary
    from public.matches m left join public.tournaments t on t.id = m.tournament_id
    where m.status in ('completed', 'forfeited') and t.deleted_at is null
    order by coalesce(m.completed_at, m.forfeited_at) desc nulls last limit 30;
  end if;
end;
$$;
revoke all on function public.public_matches(text) from public;
grant execute on function public.public_matches(text) to anon, authenticated;

create index matches_finished_idx on public.matches ((coalesce(completed_at, forfeited_at)) desc nulls last)
  where status in ('completed', 'forfeited');
create index matches_live_idx on public.matches (started_at desc nulls last) where status = 'live';
