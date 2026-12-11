-- Public overlay snapshot for https://essportsbd.com/overlay/<token> (docs/specs/streaming-overlay-web-spec.md §3).
--
-- * The only function anon may call. It finds the stream by its overlay token and returns broadcast data only:
--   tournament name, city and format, the overlay settings, the followed match's live score and the active graphic.
--   No emails, phones, profile ids or account data. An unknown or rotated token returns null.
-- * The live score is worked out from the match's ball events with the scorer's own rules
--   (src/features/scoring/engine/score-delivery.ts): a batter's runs exclude wides, byes and leg-byes; balls faced
--   exclude wides; bowlers are not charged byes or leg-byes; run outs are not bowler wickets; an odd run count and
--   the end of an over swap the batters; the next batter takes the dismissed batter's end.
-- * The overlay page refetches this on a Realtime broadcast from the scorer app and polls it every few seconds.

create function public.overlay_player(p_match uuid, p_key text) returns text
language sql stable security definer set search_path = '' as $$
  select name from public.match_players where match_id = p_match and key = p_key;
$$;

create function public.overlay_batter(p_match uuid, p_innings smallint, p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when p_key is null then null else jsonb_build_object(
    'name', public.overlay_player(p_match, p_key), 'runs', b.runs, 'balls', b.balls, 'fours', b.fours, 'sixes', b.sixes,
    'strike_rate', case when b.balls > 0 then round(b.runs * 100.0 / b.balls, 1) else 0 end) end
  from (
    select coalesce(sum(case when delivery_kind in ('runs', 'no-ball', 'wicket') then runs else 0 end), 0)::int as runs,
      count(*) filter (where delivery_kind <> 'wide')::int as balls,
      count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 4)::int as fours,
      count(*) filter (where delivery_kind in ('runs', 'no-ball') and runs = 6)::int as sixes
    from public.ball_events
    where match_id = p_match and innings = p_innings and voided_at is null and kind = 'delivery' and striker_key = p_key
  ) b;
$$;

create function public.overlay_bowler(p_match uuid, p_innings smallint, p_key text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when p_key is null then null else jsonb_build_object(
    'name', public.overlay_player(p_match, p_key), 'balls', b.balls, 'overs', (b.balls / 6) || '.' || (b.balls % 6),
    'runs', b.runs, 'wickets', b.wickets) end
  from (
    select count(*) filter (where is_legal)::int as balls,
      coalesce(sum(case when delivery_kind in ('bye', 'leg-bye') then 0 else total_runs end), 0)::int as runs,
      count(*) filter (where delivery_kind = 'wicket' and dismissal is distinct from 'Run out')::int as wickets
    from public.ball_events
    where match_id = p_match and innings = p_innings and voided_at is null and kind = 'delivery' and bowler_key = p_key
  ) b;
$$;

-- Deliveries of one over (0-based) as ball pills. An extra after the sixth legal ball belongs to the next over.
create function public.overlay_over(p_match uuid, p_innings smallint, p_over int) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', delivery_kind, 'runs', runs, 'total', total_runs,
    'label', case delivery_kind when 'runs' then runs::text when 'wide' then 'Wd' when 'no-ball' then 'Nb'
      when 'bye' then 'B' when 'leg-bye' then 'Lb' else 'W' end) order by seq), '[]'::jsonb)
  from (
    select e.*, (sum(case when e.is_legal then 1 else 0 end) over (order by e.seq)
      - case when e.is_legal then 1 else 0 end) / 6 as over_no
    from public.ball_events e
    where e.match_id = p_match and e.innings = p_innings and e.voided_at is null and e.kind = 'delivery'
  ) d where over_no = p_over;
$$;

create function public.overlay_team(m public.matches, p_side text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case p_side
    when 'a' then jsonb_build_object('name', m.team_a_name, 'short', m.team_a_short, 'tone', m.team_a_tone,
      'logo', coalesce(m.team_a_image_url, (select logo_url from public.teams where id = m.team_a_id)),
      'players', (select coalesce(jsonb_agg(name order by sort_order), '[]'::jsonb) from public.match_players
        where match_id = m.id and side = 'a' and in_playing_xi))
    else jsonb_build_object('name', m.team_b_name, 'short', m.team_b_short, 'tone', m.team_b_tone,
      'logo', coalesce(m.team_b_image_url, (select logo_url from public.teams where id = m.team_b_id)),
      'players', (select coalesce(jsonb_agg(name order by sort_order), '[]'::jsonb) from public.match_players
        where match_id = m.id and side = 'b' and in_playing_xi))
  end;
$$;

create function public.get_public_overlay_snapshot(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_stream public.tournament_streams;
  v_t public.tournaments;
  m public.matches;
  v_graphic text;
  v_innings smallint;
  v_first text;
  v_bat text;
  v_runs int; v_wkts int; v_balls int; v_target int;
  d public.ball_events;
  v_from bigint;
  v_s text; v_n text; v_b text; v_x text;
  e record;
  v_over jsonb;
  v_over_no int;
  v_match jsonb;
  v_data jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{48}$' then return null; end if;
  select s.* into v_stream from public.tournament_stream_tokens k
    join public.tournament_streams s using (tournament_id) where k.overlay_token = p_token;
  if not found then return null; end if;
  select * into v_t from public.tournaments where id = v_stream.tournament_id and deleted_at is null;
  if not found then return null; end if;
  v_graphic := v_stream.overlay_state ->> 'active_graphic';
  select * into m from public.matches where id = v_stream.active_match_id and tournament_id = v_t.id;

  if m.id is not null then
    select coalesce(max(innings), 1) into v_innings from public.ball_events where match_id = m.id and voided_at is null;
    v_first := case when m.toss_decision = 'bowl' then (case m.toss_winner_side when 'a' then 'b' else 'a' end)
      else coalesce(m.toss_winner_side, 'a') end;
    v_bat := case when v_innings = 1 then v_first when v_first = 'a' then 'b' else 'a' end;
    select coalesce(sum(total_runs), 0), count(*) filter (where delivery_kind = 'wicket'), count(*) filter (where is_legal)
      into v_runs, v_wkts, v_balls
      from public.ball_events where match_id = m.id and innings = v_innings and voided_at is null and kind = 'delivery';
    if v_innings = 2 then
      select coalesce(sum(total_runs), 0) + 1 into v_target
        from public.ball_events where match_id = m.id and innings = 1 and voided_at is null and kind = 'delivery';
    end if;

    -- Who is at the crease now: the last delivery's batters after its strike changes, or the innings opening.
    select * into d from public.ball_events
      where match_id = m.id and innings = v_innings and voided_at is null and kind = 'delivery' order by seq desc limit 1;
    if d.id is not null then
      v_s := d.striker_key; v_n := d.non_striker_key; v_b := d.bowler_key; v_from := d.seq;
      if d.runs % 2 = 1 then v_x := v_s; v_s := v_n; v_n := v_x; end if;
      if d.delivery_kind = 'wicket' and d.next_batter_key is not null then
        if v_s = d.out_key then v_s := d.next_batter_key; elsif v_n = d.out_key then v_n := d.next_batter_key; end if;
      end if;
      if d.is_legal and v_balls % 6 = 0 then v_x := v_s; v_s := v_n; v_n := v_x; end if;
    else
      select striker_key, non_striker_key, bowler_key, seq into v_s, v_n, v_b, v_from from public.ball_events
        where match_id = m.id and innings = v_innings and voided_at is null and kind = 'innings_start'
        order by seq desc limit 1;
    end if;
    for e in select kind, bowler_key from public.ball_events
      where match_id = m.id and innings = v_innings and voided_at is null and kind in ('bowler', 'swap_ends')
        and seq > coalesce(v_from, 0) order by seq loop
      if e.kind = 'bowler' then v_b := e.bowler_key; else v_x := v_s; v_s := v_n; v_n := v_x; end if;
    end loop;

    v_match := jsonb_build_object(
      'id', m.id, 'status', m.status, 'overs_limit', m.overs_limit, 'innings', v_innings,
      'result_summary', m.result_summary,
      'batting', public.overlay_team(m, v_bat) - 'players',
      'bowling', public.overlay_team(m, case v_bat when 'a' then 'b' else 'a' end) - 'players',
      'score', jsonb_build_object('runs', v_runs, 'wickets', v_wkts, 'balls', v_balls,
        'overs', (v_balls / 6) || '.' || (v_balls % 6), 'target', v_target,
        'runs_needed', case when v_target is not null then greatest(v_target - v_runs, 0) end,
        'balls_left', case when v_target is not null then greatest(m.overs_limit * 6 - v_balls, 0) end,
        'required_run_rate', case when v_target is not null and m.overs_limit * 6 > v_balls
          then round(greatest(v_target - v_runs, 0) * 6.0 / (m.overs_limit * 6 - v_balls), 2) end),
      'striker', public.overlay_batter(m.id, v_innings, v_s),
      'non_striker', public.overlay_batter(m.id, v_innings, v_n),
      'bowler', public.overlay_bowler(m.id, v_innings, v_b),
      'this_over', public.overlay_over(m.id, v_innings, v_balls / 6),
      'last_ball', (select jsonb_build_object('id', id, 'kind', delivery_kind, 'runs', runs, 'innings', innings)
        from public.ball_events where match_id = m.id and voided_at is null and kind = 'delivery'
        order by seq desc limit 1)
    );
  end if;

  if v_graphic = 'Lineup' and m.id is not null then
    v_data := jsonb_build_object('team_a', public.overlay_team(m, 'a'), 'team_b', public.overlay_team(m, 'b'));
  elsif v_graphic = 'Player card' and m.id is not null then
    v_data := v_match -> 'striker';
  elsif v_graphic = 'Over summary' and m.id is not null then
    -- The over in progress, or the one just finished when the new over has no ball yet.
    v_over_no := v_balls / 6;
    v_over := public.overlay_over(m.id, v_innings, v_over_no);
    if jsonb_array_length(v_over) = 0 and v_over_no > 0 then
      v_over_no := v_over_no - 1;
      v_over := public.overlay_over(m.id, v_innings, v_over_no);
    end if;
    v_data := jsonb_build_object('over', v_over_no + 1, 'balls', v_over,
      'runs', (select coalesce(sum((b ->> 'total')::int), 0) from jsonb_array_elements(v_over) b));
  elsif v_graphic = 'Points table' then
    -- shortcut: the latest round's rows, every group mixed and cut to 8; split by group if a graphic needs it.
    select coalesce(jsonb_agg(jsonb_build_object('pos', pos, 'team', name, 'short', short_name, 'played', played,
      'won', won, 'lost', lost, 'nrr', nrr, 'points', points) order by pos), '[]'::jsonb) into v_data
    from (
      select row_number() over (order by points desc, nrr desc nulls last, name) as pos, *
      from public.tournament_standings
      where tournament_id = v_t.id
        and round = (select max(round) from public.tournament_standings where tournament_id = v_t.id)
      order by pos limit 8
    ) s;
  end if;

  return jsonb_build_object(
    'tournament', jsonb_build_object('name', v_t.name, 'city', v_t.city, 'format', v_t.match_format),
    'overlay_state', v_stream.overlay_state,
    'match', v_match,
    'graphic', case when v_data is null then null else jsonb_build_object('type', v_graphic, 'data', v_data) end
  );
end;
$$;

revoke all on function public.overlay_player(uuid, text), public.overlay_batter(uuid, smallint, text),
  public.overlay_bowler(uuid, smallint, text), public.overlay_over(uuid, smallint, int),
  public.overlay_team(public.matches, text) from public, anon, authenticated;
revoke all on function public.get_public_overlay_snapshot(text) from public;
grant execute on function public.get_public_overlay_snapshot(text) to anon, authenticated;
