// Data for the Leaderboards screen: one ranked board for the chosen list, place and time.
import { useQuery } from '@tanstack/react-query';
import { startOfMonth, startOfWeek } from 'date-fns';

import { savedPlace, type PlaceChoice } from '@/features/places';
import { useProfile } from '@/features/profile/profile-provider';
import {
  GLOBAL_ECONOMY_MIN_BALLS, MIN_BALLS_FOR_ECONOMY, rankPlayers, type PlayerTotals, type RankedCategory,
} from '@/features/tournament/data/player-stats';
import type { StatLeader } from '@/types/cricket';

import { fetchPlayerLeaderboard, fetchTeamLeaderboard, LEADERBOARD_LIMIT } from '../server/leaderboard-repository';
import type { LeaderboardMetric, LeaderboardMode, LeaderboardPeriod, LeaderboardPlace, TeamMetric } from '../types';
import { rankTeams } from './rank-teams';

/** The boards of each list; the tournament tab keeps its extra ones (sixes, strike rate, dot balls). */
export const LEADERBOARD_METRICS = {
  team: ['wins', 'win-rate', 'total-runs', 'total-wickets'],
  bat: ['runs', 'average', 'highest'],
  bowl: ['wickets', 'economy', 'best-figures'],
} as const satisfies Record<LeaderboardMode, readonly LeaderboardMetric[]>;

/** Economy minimum balls per time window (whole overs): 10 overs all time, 4 overs this month, 2 overs this week. */
export const PERIOD_ECONOMY_MIN_BALLS: Record<LeaderboardPeriod, number> = {
  all: GLOBAL_ECONOMY_MIN_BALLS,
  month: 24,
  week: MIN_BALLS_FOR_ECONOMY,
};

/** Inclusive UTC ISO start timestamp for the selected period in local time, or undefined for all time. */
export function periodStartIso(period: LeaderboardPeriod, now = new Date()): string | undefined {
  if (period === 'month') return startOfMonth(now).toISOString();
  if (period === 'week') return startOfWeek(now, { weekStartsOn: 0 }).toISOString();
  return undefined;
}

const isTeamMetric = (metric: LeaderboardMetric): metric is TeamMetric => LEADERBOARD_METRICS.team.some((item) => item === metric);

type Board = {
  board: RankedCategory;
  /** The viewer, or their best team, with the rank among everyone; null when not on this list. */
  own: StatLeader | null;
  /** Team pictures by id. Players' photos are fetched by the board itself. */
  logos?: Record<string, string>;
};

/** Ranks the rows shown, and gives the viewer's own row the rank the server worked out among everyone. */
function toBoard<T extends { rank: number }>(rows: T[], isOwn: (row: T) => boolean, rank: (rows: T[]) => RankedCategory): Board {
  const mine = rows.find(isOwn);
  const [own] = mine ? rank([mine]).leaders : [];
  return { board: rank(rows.slice(0, LEADERBOARD_LIMIT)), own: own && mine ? { ...own, rank: mine.rank } : null };
}

async function fetchBoard(metric: LeaderboardMetric, place: LeaderboardPlace, period: LeaderboardPeriod, viewerId: string): Promise<Board> {
  const filters = { place, since: periodStartIso(period) };
  if (isTeamMetric(metric)) {
    const teams = await fetchTeamLeaderboard(metric, filters);
    const logos = Object.fromEntries(teams.flatMap((team) => (team.logoUrl ? [[team.teamId, team.logoUrl]] : [])));
    return { ...toBoard(teams, (team) => team.mine, (rows) => rankTeams(rows, metric)), logos };
  }
  const minEconomyBalls = PERIOD_ECONOMY_MIN_BALLS[period];
  const rank = (rows: PlayerTotals[]) => {
    const ranked = rankPlayers(rows, { minEconomyBalls, showOvers: true });
    const board = [...ranked.bat, ...ranked.bowl].find((category) => category.id === metric);
    if (!board) throw new Error(`No leaderboard for ${metric}`);
    return board;
  };
  return toBoard(await fetchPlayerLeaderboard(metric, filters, minEconomyBalls), (player) => player.profileId === viewerId, rank);
}

/**
 * One leaderboard across every tournament, for any division or area; no place is the whole country. Friendlies and zoned
 * (ownerless) teams never count. `home` is the viewer's own place, and `inPlace` whether the chosen one includes it.
 */
export function useLeaderboard(metric: LeaderboardMetric, chosen: PlaceChoice, period: LeaderboardPeriod) {
  const { profile } = useProfile();
  const { id } = profile;
  const home = savedPlace(profile);
  const place: LeaderboardPlace = chosen.area ? { areaId: chosen.area.id } : chosen.division ? { division: chosen.division } : {};
  const board = useQuery({
    queryKey: ['leaderboard', metric, period, place, id] as const,
    queryFn: () => fetchBoard(metric, place, period, id),
    staleTime: 30_000,
  });
  const inPlace = chosen.area ? chosen.area.id === home.area?.id : !chosen.division || chosen.division === home.division;
  return { board, home, inPlace, avatarUri: profile.avatarUri };
}
