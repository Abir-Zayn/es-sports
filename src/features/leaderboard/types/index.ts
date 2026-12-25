import type { StatMode } from '@/types/cricket';

export type LeaderboardPeriod = 'all' | 'month' | 'week';
export type LeaderboardMode = 'team' | StatMode;
export type TeamMetric = 'wins' | 'win-rate' | 'total-runs' | 'total-wickets';
export type PlayerMetric = 'runs' | 'average' | 'highest' | 'wickets' | 'economy' | 'best-figures';
export type LeaderboardMetric = TeamMetric | PlayerMetric;

/** Where to look: one area, one division, or with neither the whole country. */
export type LeaderboardPlace = { division?: string; areaId?: number };

/** One team's finished tournament matches. A tie or draw is neither a win nor a loss. */
export type TeamTotals = {
  teamId: string; name: string; shortName: string; logoUrl: string | null; division: string | null; area: string | null;
  matches: number; wins: number; losses: number;
  /** Runs scored, extras included. */
  runs: number;
  /** Wickets taken, run outs included. */
  wickets: number;
  rank: number;
  /** The viewer belongs to this team. */
  mine: boolean;
};
