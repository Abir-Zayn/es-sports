// The schedule of a published tournament, in `tournament_fixtures`. Publishing replaces the whole schedule; after
// that the owner moves or cancels one match at a time, and the teams playing are notified.
import { traceApi } from '@/lib/api-log';
import { supabase } from '@/lib/supabase';
import type { AvatarTone } from '@/theme';

import { toTournamentError } from '../data/tournament-errors';
import { groundsOf } from './slots';
import type { Schedule, ScheduledMatch, ScheduleMode, SideRef, SlotSettings, StageName, LinkedMatch } from './types';

const stages: readonly StageName[] = ['League', 'Round of 16', 'Quarter-final', 'Semi-final', 'Final'];
const tones: readonly AvatarTone[] = ['blue', 'yellow', 'neutral'];
/** 16 teams in a league with knockouts is 123 matches; the server allows 200. */
const FIXTURE_LIMIT = 1200;
const DEFAULT_SETTINGS: SlotSettings = { perDay: 2, firstStartMin: 9 * 60, grounds: 1 };

type TeamRow = { id: string; name: string; short_name: string; tone?: string | null; logo_url?: string | null } | null;
type FixtureRow = {
  id: string; number: number; stage: string; round: number; home_label: string | null; away_label: string | null;
  match_date: string; start_min: number; status: string; cancel_reason: string | null; match_id: string | null;
  home: TeamRow; away: TeamRow; match: LinkedMatch | null;
};

function side(team: TeamRow, label: string | null): SideRef {
  if (team) {
    const tone = tones.find((item) => item === team.tone) ?? 'neutral';
    return {
      kind: 'team',
      team: { id: team.id, name: team.name, short: team.short_name, tone, logoUrl: team.logo_url ?? null },
    };
  }
  // A team deleted after its match was cancelled leaves neither; the old match still needs a name.
  return { kind: 'tbd', label: label ?? 'Team removed' };
}

export function toScheduledMatch(row: FixtureRow): ScheduledMatch {
  return {
    id: row.id, number: row.number, stage: stages.find((s) => s === row.stage) ?? 'League', round: row.round,
    home: side(row.home, row.home_label), away: side(row.away, row.away_label), date: row.match_date, startMin: row.start_min,
    cancelled: row.status === 'cancelled' ? { reason: row.cancel_reason ?? '' } : undefined, started: row.match_id !== null, finished: row.match?.status === 'completed', match: row.match ?? undefined,
  };
}

/** The published schedule, or null when the owner has not published one yet. */
export async function fetchServerSchedule(tournamentId: string): Promise<Schedule | null> {
  const [settings, fixtures, groundsRow] = await Promise.all([
    traceApi('schedule.settings', { tournamentId }, () => supabase.from('tournaments')
      .select('schedule_mode, slots_per_day, first_start_min, schedule_published_at').eq('id', tournamentId).maybeSingle()),
    traceApi('schedule.fixtures', { tournamentId }, () => supabase.from('tournament_fixtures')
      .select('id, number, stage, round, home_label, away_label, match_date, start_min, status, cancel_reason, match_id, home:teams!tournament_fixtures_home_team_id_fkey(id, name, short_name, tone, logo_url), away:teams!tournament_fixtures_away_team_id_fkey(id, name, short_name, tone, logo_url), match:matches!tournament_fixtures_match_id_fkey(id, status, team_a_runs, team_a_wickets, team_a_balls, team_b_runs, team_b_wickets, team_b_balls, overs_limit, winner_side, result_summary, completed_at)')
      .eq('tournament_id', tournamentId).order('match_date').order('start_min').limit(FIXTURE_LIMIT)),
    // Its own query so a server without the grounds column still loads the schedule (one ground).
    supabase.from('tournaments').select('schedule_grounds').eq('id', tournamentId).maybeSingle(),
  ]);
  if (settings.error) throw toTournamentError(settings.error);
  if (fixtures.error) throw toTournamentError(fixtures.error);
  const row = settings.data;
  if (!row?.schedule_published_at) return null;
  return {
    tournamentId,
    mode: row.schedule_mode === 'manual' ? 'manual' : 'auto',
    settings: { perDay: row.slots_per_day ?? DEFAULT_SETTINGS.perDay, firstStartMin: row.first_start_min ?? DEFAULT_SETTINGS.firstStartMin,
      grounds: (groundsRow.data as { schedule_grounds?: number } | null)?.schedule_grounds ?? 1 },
    matches: (fixtures.data ?? []).map(toScheduledMatch),
    publishedAt: row.schedule_published_at,
  };
}

const sidePayload = (prefix: 'home' | 'away', ref: SideRef) =>
  ref.kind === 'team' ? { [`${prefix}_team`]: ref.team.id } : { [`${prefix}_label`]: ref.label };

/** The body `publish_tournament_schedule` reads. Cancelled matches are left out: a new schedule starts clean. */
export function schedulePayload(mode: ScheduleMode, settings: SlotSettings, matches: ScheduledMatch[]) {
  return {
    mode, per_day: settings.perDay, first_start_min: settings.firstStartMin,
    matches: matches.filter((m) => !m.cancelled).map((m) => ({
      number: m.number, stage: m.stage, round: m.round, match_date: m.date, start_min: m.startMin,
      ...sidePayload('home', m.home), ...sidePayload('away', m.away),
    })),
  };
}

/** Replaces the schedule and returns it as the server now has it. Owner only; refused once a match has started. */
export async function publishServerSchedule(tournamentId: string, mode: ScheduleMode, settings: SlotSettings, matches: ScheduledMatch[]): Promise<Schedule> {
  const before = await fetchServerSchedule(tournamentId);
  const onServer = new Set((before?.matches ?? []).map((m) => m.id));
  const append = Boolean(before?.matches.some((m) => m.started));
  // Before publishing, so the server's clash check allows matches at the same time. Skipped for one ground.
  if (groundsOf(settings) > 1) {
    const { error: groundsError } = await supabase.rpc('set_schedule_grounds', { p_tournament: tournamentId, p_grounds: groundsOf(settings) });
    if (groundsError) throw toTournamentError(groundsError);
  }
  const p = schedulePayload(mode, settings, append ? matches.filter((m) => !onServer.has(m.id)) : matches);
  const { error } = await traceApi('schedule.publish', { tournamentId, matches: p.matches.length, append }, () => append
    ? supabase.rpc('add_tournament_fixtures', { p_tournament: tournamentId, p })
    : supabase.rpc('publish_tournament_schedule', { p_tournament: tournamentId, p }));
  if (error) throw toTournamentError(error);
  const saved = await fetchServerSchedule(tournamentId);
  if (!saved) throw toTournamentError(null);
  return saved;
}

/** Moves one published match. The teams playing are notified. */
export async function rescheduleFixture(fixtureId: string, date: string, startMin: number): Promise<void> {
  const { error } = await traceApi('schedule.move', { fixtureId, date, startMin }, () => supabase.rpc('reschedule_tournament_fixture', { p_fixture: fixtureId, p_date: date, p_start_min: startMin }));
  if (error) throw toTournamentError(error);
}

/** Cancels one published match with a reason the teams are shown. A repeat is fine. */
export async function cancelFixture(fixtureId: string, reason: string): Promise<void> {
  const { error } = await traceApi('schedule.cancel', { fixtureId }, () => supabase.rpc('cancel_tournament_fixture', { p_fixture: fixtureId, p_reason: reason.trim() }));
  if (error) throw toTournamentError(error);
}
