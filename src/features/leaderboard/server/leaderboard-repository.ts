// The leaderboard functions. Each returns the best players or teams for one metric, place and time, at most 100, then the viewer's
// own row when it ranks lower.
import type { PlayerTotals } from '@/features/tournament/data/player-stats';
import { toPlayerTotals } from '@/features/tournament/data/player-stats-repository';
import { toTournamentError } from '@/features/tournament/data/tournament-errors';
import { traceApi } from '@/lib/api-log';
import { supabase } from '@/lib/supabase';

import type { LeaderboardPlace, PlayerMetric, TeamMetric, TeamTotals } from '../types';

export const LEADERBOARD_LIMIT = 100;

export type RankedPlayer = PlayerTotals & { rank: number };

type Filters = { place: LeaderboardPlace; since?: string };

const filterArgs = ({ place, since }: Filters) => ({
  p_limit: LEADERBOARD_LIMIT,
  ...(place.division ? { p_division: place.division } : {}),
  ...(place.areaId ? { p_area_id: place.areaId } : {}),
  ...(since ? { p_since: since } : {}),
});

export async function fetchPlayerLeaderboard(metric: PlayerMetric, filters: Filters, minBalls: number): Promise<RankedPlayer[]> {
  const args = { p_metric: metric, p_min_balls: minBalls, ...filterArgs(filters) };
  const { data, error } = await traceApi('leaderboard.players', { metric, since: filters.since ?? 'all' }, () =>
    supabase.rpc('leaderboard_players', args));
  if (error) throw toTournamentError(error);
  return (data ?? []).map((row) => ({ ...toPlayerTotals(row), rank: row.rank }));
}

export async function fetchTeamLeaderboard(metric: TeamMetric, filters: Filters): Promise<TeamTotals[]> {
  const args = { p_metric: metric, ...filterArgs(filters) };
  const { data, error } = await traceApi('leaderboard.teams', { metric, since: filters.since ?? 'all' }, () =>
    supabase.rpc('leaderboard_teams', args));
  if (error) throw toTournamentError(error);
  return (data ?? []).map((row) => ({
    teamId: row.team_id, name: row.name, shortName: row.short_name, logoUrl: row.logo_url, division: row.division, area: row.area,
    matches: row.matches ?? 0, wins: row.wins ?? 0, losses: row.losses ?? 0,
    runs: row.runs ?? 0, wickets: row.wickets ?? 0, rank: row.rank, mine: row.mine ?? false,
  }));
}
