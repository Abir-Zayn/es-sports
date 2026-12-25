import { supabase } from '@/lib/supabase';

import type { PersistOp } from './event-rows';
import { FRIENDLY_REF_PREFIX } from './match-rows';
import { scoringError } from './scoring-errors';
import type { BallEventRow, MatchInsert, MatchRow, PlayerRow, ResultUpdate } from './types';
import { isUuid } from './uuid';

const MATCH_COLUMNS = 'id, tournament_id, fixture_ref, created_by, title, team_a_name, team_a_short, team_a_tone, team_a_image_url, '
  + 'team_b_name, team_b_short, team_b_tone, team_b_image_url, overs_limit, overs_per_bowler, min_overs_per_bowler, short_pitch, match_days, venue, status, toss_winner_side, toss_decision, record_shots, '
  + 'started_at, completed_at, result_type, winner_side, score_head';
/** Also when the match is due to start, which only spectators are shown. */
const SPECTATOR_COLUMNS = `${MATCH_COLUMNS}, scheduled_at, tournament_fixtures!tournament_fixtures_match_id_fkey(match_date, start_min)`;
const PLAYER_COLUMNS = 'match_id, key, side, name, role, in_playing_xi, sort_order, profile_id';
const EVENT_COLUMNS = 'id, match_id, seq, innings, kind, striker_key, non_striker_key, bowler_key, delivery_kind, '
  + 'runs, total_runs, is_legal, dismissal, out_key, next_batter_key, fielder_key, angle, voided_at';
const PAGE = 500;

export { isUuid };

/**
 * Finds the match a scorer screen should open. A match id opens that match. Any other id is a fixture
 * reference: it resumes the newest match from this user that is still live, or returns null so a new
 * one starts. A forfeited match is opened too, so the scorer is told it was forfeited instead of finding
 * nothing. A friendly reference names one match only, so it opens that match finished or not.
 */
export async function findMatch(routeId: string, userId: string): Promise<MatchRow | null> {
  const query = supabase.from('matches').select(MATCH_COLUMNS);
  const { data, error } = isUuid(routeId)
    ? await query.eq('id', routeId).maybeSingle<MatchRow>()
    : await (routeId.startsWith(FRIENDLY_REF_PREFIX) ? query : query.in('status', ['live', 'forfeited']))
      .eq('created_by', userId).eq('fixture_ref', routeId).order('created_at', { ascending: false }).limit(1).maybeSingle<MatchRow>();
  if (error) throw error;
  return data;
}

/**
 * Finds a match for someone watching it. A uuid opens that match; any other id is a fixture reference, which
 * opens the newest match scored from it by anyone. Null when there is none.
 */
export async function findSpectatorMatch(id: string): Promise<MatchRow | null> {
  const query = supabase.from('matches').select(SPECTATOR_COLUMNS);
  const { data, error } = isUuid(id)
    ? await query.eq('id', id).maybeSingle<MatchRow>()
    : await query.eq('fixture_ref', id).order('created_at', { ascending: false }).limit(1).maybeSingle<MatchRow>();
  if (error) throw error;
  return data;
}

export async function fetchPlayers(matchId: string): Promise<PlayerRow[]> {
  const { data, error } = await supabase.from('match_players').select(PLAYER_COLUMNS).eq('match_id', matchId)
    .returns<PlayerRow[]>();
  if (error) throw error;
  return data;
}

export type TournamentIntroMeta = { name: string | null; venue: string | null };

/** Best-effort lookup of tournament name and ground for the match-start graphic. Never blocks scoring. */
export async function fetchTournamentIntroMeta(tournamentId: string): Promise<TournamentIntroMeta | null> {
  try {
    const { data, error } = await supabase
      .from('tournaments')
      .select('name, venue, city')
      .eq('id', tournamentId)
      .maybeSingle<{ name: string | null; venue: string | null; city: string | null }>();
    if (error || !data) return null;
    const location = [data.venue?.trim(), data.city?.trim()].filter(Boolean).join(', ') || null;
    return { name: data.name?.trim() || null, venue: location };
  } catch {
    return null;
  }
}

/** The account the app is signed in as now, read from the stored session without a network call. */
export async function signedInUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Ask the database, the authority for scoring permission, before opening a saved match. */
export async function canScoreMatch(matchId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('can_score_match', { p_match: matchId });
  if (error) throw error;
  return data === true;
}

/** Every event of a match that has not been undone, in order, fetched a page at a time. */
export async function fetchEvents(matchId: string): Promise<BallEventRow[]> {
  const rows: BallEventRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from('ball_events').select(EVENT_COLUMNS)
      .eq('match_id', matchId).is('voided_at', null).order('seq').range(from, from + PAGE - 1)
      .returns<BallEventRow[]>();
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

/** Writes the match and its squads. Safe to repeat: rows that already exist are left as they are. */
export async function createMatch(match: MatchInsert, players: PlayerRow[], scorers: string[] = []): Promise<void> {
  const created = await supabase.from('matches').upsert(match, { onConflict: 'id', ignoreDuplicates: true });
  if (created.error) throw created.error;
  const existing = await fetchPlayers(match.id);
  const missing = players.filter((player) => !existing.some((row) => row.key === player.key));
  if (missing.length) {
    const squads = await supabase.from('match_players')
      .upsert(missing, { onConflict: 'match_id,key', ignoreDuplicates: true });
    if (squads.error) throw squads.error;
  }
  if (scorers.length === 0) return;
  const assigned = await supabase.from('match_scorers')
    .upsert(scorers.map((user_id) => ({ match_id: match.id, user_id })), { onConflict: 'match_id,user_id', ignoreDuplicates: true });
  if (assigned.error) throw assigned.error;
}

/** Start a previously saved setup. RLS still checks the creator or assigned scorer. */
export async function startSavedMatch(matchId: string, recordShots: boolean, startedAt: string, tossWinner?: 'a' | 'b', tossDecision?: 'bat' | 'bowl'): Promise<void> {
  const { data, error } = await supabase.from('matches')
    .update({ status: 'live', started_at: startedAt, record_shots: recordShots,
      ...(tossWinner && tossDecision ? { toss_winner_side: tossWinner, toss_decision: tossDecision } : {}) })
    .eq('id', matchId).in('status', ['scheduled', 'live']).select('id');
  if (error) throw error;
  expectChange(data, 'start this match');
}

/** Updates whether shot directions are recorded for an in-progress match. RLS checks the assigned scorer. */
export async function setRecordShots(matchId: string, recordShots: boolean): Promise<void> {
  const { data, error } = await supabase.from('matches')
    .update({ record_shots: recordShots })
    .eq('id', matchId).in('status', ['scheduled', 'live']).select('id');
  if (error) throw error;
  expectChange(data, 'update shot recording');
}

// The generated types make every rpc argument a non-null string, but the functions accept a null head.
const headArg = (head: string | null): string => head as string;

/**
 * Applies one saved change. Inserts are keyed by event id, so a retry after a lost reply cannot duplicate a ball.
 * Inserts and undos name `expectedHead`, the last write this phone believes the match accepted (null for none),
 * and undos their own operation id (`voidId`). The server refuses a write when another device wrote since,
 * which becomes a `ScoringConflictError`. It also turns empty optional player keys in older outboxes into null.
 */
export async function applyOp(matchId: string, op: PersistOp, voidId: string | null, expectedHead: string | null): Promise<void> {
  if (op.kind === 'insert') {
    const { error } = await supabase.rpc('append_ball_event', { p_row: op.row, p_expected_head: headArg(expectedHead) });
    if (error) throw scoringError(error);
  } else if (op.kind === 'angle') {
    const { data, error } = await supabase.from('ball_events').update({ angle: op.angle }).eq('id', op.id).select('id');
    if (error) throw error;
    expectChange(data, 'save the shot direction');
  } else {
    const { error } = await supabase.rpc('void_ball_events_from',
      { p_match: matchId, p_event: op.fromId, p_op: headArg(voidId), p_expected_head: headArg(expectedHead) });
    if (error) throw scoringError(error);
  }
}

/** Row level security turns a forbidden update into "0 rows changed" with no error, so check for that. */
function expectChange(rows: unknown[] | null, action: string): void {
  if (!rows || rows.length === 0) throw new Error(`You are not allowed to ${action} for this match.`);
}

export async function saveResult(matchId: string, result: ResultUpdate, opId: string, expectedHead: string | null): Promise<void> {
  const { error } = await supabase.rpc('save_match_result',
    { p_match: matchId, p_result: result, p_op: opId, p_expected_head: headArg(expectedHead) });
  if (error) throw scoringError(error);
}

/** Undoing the last ball of a finished match puts it back to live and clears the result. */
export async function reopenMatch(matchId: string, opId: string, expectedHead: string | null): Promise<void> {
  const { error } = await supabase.rpc('reopen_match', { p_match: matchId, p_op: opId, p_expected_head: headArg(expectedHead) });
  if (error) throw scoringError(error);
}

/**
 * The id of the last guarded write the match accepted, or null for none. A match created offline is not on the
 * server until its `create` is sent, so a missing match has no head rather than being an error.
 */
export async function fetchScoreHead(matchId: string): Promise<string | null> {
  const { data, error } = await supabase.from('matches').select('score_head').eq('id', matchId)
    .maybeSingle<{ score_head: string | null }>();
  if (error) throw error;
  return data?.score_head ?? null;
}
