import type { RankedCategory } from '@/features/tournament/data/player-stats';

import type { TeamMetric, TeamTotals } from '../types';

/** A win rate needs this many matches, so one win from one match cannot lead. The server applies the same minimum. */
export const MIN_MATCHES_FOR_WIN_RATE = 3;

const winRate = (team: TeamTotals) => (team.matches > 0 ? team.wins / team.matches : 0);

type Spec = {
  label: string; unit: string; valueHeading: string; secondaryHeading: string; note?: string;
  order: (a: TeamTotals, b: TeamTotals) => number;
  value: (team: TeamTotals) => string;
  secondary: (team: TeamTotals) => string;
};

const played = { secondaryHeading: 'Played', secondary: (team: TeamTotals) => String(team.matches) };

/** Teams level on a total: the one that needed fewer matches ranks higher. */
const specs: Record<TeamMetric, Spec> = {
  wins: { ...played, label: 'Most wins', unit: 'wins', valueHeading: 'WINS',
    order: (a, b) => b.wins - a.wins || a.matches - b.matches, value: (team) => String(team.wins) },
  'win-rate': { label: 'Best win rate', unit: 'win rate', valueHeading: 'WIN %', secondaryHeading: 'Won',
    note: `At least ${MIN_MATCHES_FOR_WIN_RATE} matches played.`,
    order: (a, b) => winRate(b) - winRate(a) || b.wins - a.wins,
    value: (team) => `${Math.round(winRate(team) * 100)}%`, secondary: (team) => `${team.wins} of ${team.matches}` },
  'total-runs': { ...played, label: 'Total runs', unit: 'runs', valueHeading: 'RUNS',
    order: (a, b) => b.runs - a.runs || a.matches - b.matches, value: (team) => String(team.runs) },
  'total-wickets': { ...played, label: 'Total wickets', unit: 'wkts', valueHeading: 'WKTS',
    order: (a, b) => b.wickets - a.wickets || a.matches - b.matches, value: (team) => String(team.wickets) },
};

/** Teams best first. Teams level on every count share a rank and the next rank skips (1, 1, 3), as for players. */
export function rankTeams(teams: TeamTotals[], metric: TeamMetric): RankedCategory {
  const { order, value, secondary, note, ...headings } = specs[metric];
  const sorted = [...teams].sort((a, b) => order(a, b) || a.name.localeCompare(b.name));
  const ranks: number[] = [];
  sorted.forEach((team, i) => ranks.push(i > 0 && order(sorted[i - 1], team) === 0 ? ranks[i - 1] : i + 1));
  return {
    id: metric, ...headings, note: note ?? null,
    leaders: sorted.map((team, i) => ({
      id: team.teamId, rank: ranks[i], initials: team.shortName, name: team.name,
      team: [team.area, team.division].filter(Boolean).join(', ') || team.shortName,
      value: value(team), secondary: secondary(team),
    })),
  };
}
