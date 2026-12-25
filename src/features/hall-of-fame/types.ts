export type HallKind = 'month' | 'season' | 'year';
/** Who chose the winner: the figures, or the fans' votes. */
export type HallPick = 'system' | 'voted';
/** The winners to show. */
export type HallFilter = 'all' | HallPick;
/** Where to look: one area, one division, or with neither the whole country. */
export type HallPlace = { division?: string; areaId?: number };

export type HallPlayer = {
  id: string; name: string; team: string; points: number;
  /** Runs per dismissal; none before 3 innings. */
  average: number | null;
  runs: number; wickets: number; votes: number;
  /** The viewer voted for this player. */
  voted: boolean;
};
export type HallTeam = { id: string; name: string; logoUrl: string | null; matches: number; wins: number; runs: number; wickets: number };

/** One award period for one place. Dates are calendar days, `yyyy-MM-dd`, both ends included. */
export type Hall = {
  startsOn: string; endsOn: string; voteUntil: string;
  /** `running`: not finished, so there are no votes yet. */
  status: 'running' | 'voting' | 'final';
  /** Best first: up to 10 players and 2 teams. */
  players: HallPlayer[]; teams: HallTeam[];
};
