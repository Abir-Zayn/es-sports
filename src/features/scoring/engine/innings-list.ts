import type { InningsResult, ScoreState, TeamCode } from '../types';

/** Every innings so far, oldest first, ending with the one in `score`. */
export const inningsList = (score: ScoreState): InningsResult[] => [...score.pastInnings, {
  team: score.battingTeam, runs: score.runs, wickets: score.wickets, balls: score.balls, declared: score.declared,
  batters: score.batters, bowlers: score.bowlers, shots: score.shots, atCrease: [score.strikerId, score.nonStrikerId],
}];

export const sideInnings = (score: ScoreState, team: TeamCode) => inningsList(score).filter((innings) => innings.team === team);

/** Everything a side has scored in the match. */
export const sideRuns = (score: ScoreState, team: TeamCode) => sideInnings(score, team).reduce((sum, innings) => sum + innings.runs, 0);

/**
 * A side's score: "150/6", or in a Test every innings the way a scoreboard writes it, "245 & 167/6d": an all-out
 * innings shows its runs only, and "d" marks a declaration. Null before the side has batted.
 */
export function sideScoreText(score: ScoreState, team: TeamCode): string | null {
  const allOut = score.playingXi[team].length - 1;
  const text = sideInnings(score, team).map(({ runs, wickets, declared }) =>
    (score.matchDays !== null && wickets >= allOut ? String(runs) : `${runs}/${wickets}${declared ? 'd' : ''}`));
  return text.length > 0 ? text.join(' & ') : null;
}
