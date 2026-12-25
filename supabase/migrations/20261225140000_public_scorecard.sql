-- The full scorecard of a finished match for visitors without an account.
--
-- * Finished matches only (completed or forfeited); a match in progress keeps its details for signed-in people.
-- * It returns the ball log, so the app builds the card with the scorer's own rules, the same as for signed-in people.
-- * A player is a name on the card and nothing more. A player's key can be their account id, so keys are replaced with
--   "p1", "p2"... and no account, creator, venue or shot direction is returned. A friendly has no title or picture, as in
--   `public_matches`.

create function public.public_scorecard(p_match uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  with m as (
    select m.*, t.name as t_name from public.matches m left join public.tournaments t on t.id = m.tournament_id
    where m.id = p_match and m.status in ('completed', 'forfeited') and t.deleted_at is null
  ), players as (
    select p.*, 'p' || row_number() over (order by p.side, p.sort_order, p.key) as pub
    from public.match_players p join m on m.id = p.match_id
  ), events as (
    select e.*, row_number() over (order by e.seq) as n
    from public.ball_events e join m on m.id = e.match_id where e.voided_at is null
  )
  select jsonb_build_object(
    'tournament_name', m.t_name,
    'match', jsonb_build_object(
      'id', m.id, 'tournament_id', null, 'fixture_ref', case when m.tournament_id is null then 'friendly-' end, 'created_by', null, 'title', m.t_name,
      'team_a_name', m.team_a_name, 'team_a_short', m.team_a_short, 'team_a_tone', m.team_a_tone,
      'team_a_image_url', case when m.tournament_id is not null then m.team_a_image_url end,
      'team_b_name', m.team_b_name, 'team_b_short', m.team_b_short, 'team_b_tone', m.team_b_tone,
      'team_b_image_url', case when m.tournament_id is not null then m.team_b_image_url end,
      'overs_limit', m.overs_limit, 'overs_per_bowler', m.overs_per_bowler, 'min_overs_per_bowler', m.min_overs_per_bowler,
      'short_pitch', m.short_pitch, 'match_days', m.match_days, 'status', m.status, 'toss_winner_side', m.toss_winner_side,
      'toss_decision', m.toss_decision, 'record_shots', false, 'started_at', m.started_at, 'completed_at', m.completed_at,
      'result_type', m.result_type),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('match_id', p.match_id, 'key', p.pub, 'side', p.side, 'name', p.name,
      'role', p.role, 'in_playing_xi', p.in_playing_xi, 'sort_order', p.sort_order, 'profile_id', null) order by p.side, p.sort_order), '[]')
      from players p),
    'events', (select coalesce(jsonb_agg(jsonb_build_object('id', 'e' || e.n, 'match_id', e.match_id, 'seq', e.n, 'innings', e.innings,
      'kind', e.kind, 'striker_key', s.pub, 'non_striker_key', ns.pub, 'bowler_key', b.pub, 'delivery_kind', e.delivery_kind,
      'runs', e.runs, 'total_runs', e.total_runs, 'is_legal', e.is_legal, 'dismissal', e.dismissal, 'out_key', o.pub,
      'next_batter_key', nb.pub, 'fielder_key', f.pub, 'angle', null, 'voided_at', null) order by e.n), '[]')
      from events e
        left join players s on s.key = e.striker_key left join players ns on ns.key = e.non_striker_key
        left join players b on b.key = e.bowler_key left join players o on o.key = e.out_key
        left join players nb on nb.key = e.next_batter_key left join players f on f.key = e.fielder_key))
  from m;
$$;
revoke all on function public.public_scorecard(uuid) from public;
grant execute on function public.public_scorecard(uuid) to anon, authenticated;
