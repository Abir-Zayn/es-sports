import { addPerformance, careerSummary, emptyCareer, type CareerTotals } from '@/lib/career-stats';
import type { PlayerCareerStatsUpdate, PlayerMatchPerformance } from '@/types/profile';

import type { Batter, Bowler, ScoreState, TeamCode } from '../types';
import { inningsList } from './innings-list';
import { matchOutcome } from './match-outcome';

/** One player's match figures, with the side they played for and the account their career belongs to. */
export type MatchPlayerLine = PlayerMatchPerformance & { team: TeamCode; profileId: string | null };

/**
 * Every playing member's figures from a finished match, added up over every innings they played. A batter
 * counts as having batted once they faced a ball, were out, or were at the crease when the innings ended.
 * Returns an empty list until the match is decided; `over` says it is, for a match that was called off.
 */
export function matchPerformances(score: ScoreState, over = matchOutcome(score) !== null): MatchPlayerLine[] {
  if (!over) return [];
  const lines = new Map<string, MatchPlayerLine>();
  const line = (team: TeamCode, player: Batter | Bowler): MatchPlayerLine => {
    const existing = lines.get(player.id);
    if (existing) return existing;
    const created: MatchPlayerLine = {
      playerId: player.id, playerName: player.name, team, profileId: player.profileId ?? null,
      batted: false, runs: 0, ballsFaced: 0, fours: 0, sixes: 0, isNotOut: false,
      ballsBowled: 0, runsConceded: 0, wicketsTaken: 0, maidens: 0,
    };
    lines.set(player.id, created);
    return created;
  };
  for (const { team: batting, batters, bowlers, atCrease } of inningsList(score)) {
    for (const b of Object.values(batters)) {
      const batted = b.balls > 0 || b.out || b.retired || atCrease.includes(b.id);
      const total = line(batting, b);
      Object.assign(total, {
        batted: total.batted || batted, runs: total.runs + b.runs, ballsFaced: total.ballsFaced + b.balls,
        fours: total.fours + b.fours, sixes: total.sixes + b.sixes, isNotOut: batted && !b.out,
      });
    }
    const fielding: TeamCode = batting === 'KK' ? 'CS' : 'KK';
    for (const b of Object.values(bowlers)) {
      const total = line(fielding, b);
      Object.assign(total, {
        ballsBowled: total.ballsBowled + b.balls, runsConceded: total.runsConceded + b.runs,
        wicketsTaken: total.wicketsTaken + b.wickets, maidens: total.maidens + b.maidens,
      });
    }
  }
  return [...lines.values()];
}

/** Impact points for picking a player of the match: a run is a point, a wicket twenty, a maiden ten. */
export const impactPoints = (p: PlayerMatchPerformance) => p.runs + p.wicketsTaken * 20 + p.maidens * 10;

export type TopPerformers = { batter: MatchPlayerLine | null; bowler: MatchPlayerLine | null; mvp: MatchPlayerLine | null };

/** Best batter (most runs, then fewest balls), best bowler (most wickets, then fewest runs) and most valuable player. */
export function topPerformers(lines: readonly MatchPlayerLine[]): TopPerformers {
  const pick = (keep: (p: MatchPlayerLine) => boolean, better: (a: MatchPlayerLine, b: MatchPlayerLine) => boolean) =>
    lines.filter(keep).reduce<MatchPlayerLine | null>((best, p) => (!best || better(p, best) ? p : best), null);
  return {
    batter: pick((p) => p.batted, (a, b) => a.runs > b.runs || (a.runs === b.runs && a.ballsFaced < b.ballsFaced)),
    bowler: pick((p) => p.ballsBowled > 0, (a, b) => a.wicketsTaken > b.wicketsTaken
      || (a.wicketsTaken === b.wicketsTaken && a.runsConceded < b.runsConceded)),
    mvp: pick(() => true, (a, b) => impactPoints(a) > impactPoints(b)),
  };
}

/**
 * The career figures each player has after this match: highest score, matches, wickets and average. `previous`
 * gives a player's career before the match (empty when unknown).
 */
export function rollupCareerStats(
  lines: readonly MatchPlayerLine[], previous: (line: MatchPlayerLine) => CareerTotals = () => emptyCareer,
): { line: MatchPlayerLine; update: PlayerCareerStatsUpdate }[] {
  return lines.map((line) => ({ line, update: careerSummary(addPerformance(previous(line), line)) }));
}
