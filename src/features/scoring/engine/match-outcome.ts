import type { ResultType, ScoreState, TeamCode } from '../types';
import { sideRuns } from './innings-list';
import { allOutAt } from './score-delivery';

export type Outcome = { type: ResultType; winner: TeamCode | null; margin: number | null };

const lastInnings = (score: ScoreState) => (score.matchDays === null ? 2 : 4);

/** How far the batting side is ahead over the whole match; negative when it trails. */
export const battingLead = (score: ScoreState) => sideRuns(score, score.battingTeam) - sideRuns(score, score.bowlingTeam);

/**
 * How the match ended, or null while it is on. Super overs are not scored, so level scores are a tie. A Test also ends
 * after three innings when the side that batted once is still ahead, and is drawn when time runs out first.
 */
export function matchOutcome(score: ScoreState): Outcome | null {
  if (!score.complete) return null;
  const last = score.innings === lastInnings(score);
  const lead = battingLead(score);
  if (last && lead > 0) return { type: 'wickets', winner: score.battingTeam, margin: allOutAt(score) - score.wickets };
  // Time can stop a Test in the middle of an innings, which then decides nothing.
  const played = score.matchDays === null || score.declared || score.allOut || score.wickets >= allOutAt(score);
  if (played && last) return lead === 0 ? { type: 'tie', winner: null, margin: null } : { type: 'runs', winner: score.bowlingTeam, margin: -lead };
  if (played && score.innings === 3 && lead < 0) return { type: 'innings', winner: score.bowlingTeam, margin: -lead };
  return score.timeUp ? { type: 'draw', winner: null, margin: null } : null;
}

/** The innings is over and the match is not, so another innings follows. */
export const awaitingInnings = (score: ScoreState) => score.complete && matchOutcome(score) === null;

/** What the next innings must score to win, when it is the last one. */
export const nextTarget = (score: ScoreState): number | null =>
  (score.innings + 1 === lastInnings(score) ? battingLead(score) + 1 : null);

/** Lead that lets the side batting first make the other bat again, by days in the match (Law 14.1). */
const FOLLOW_ON_LEAD: Record<number, number> = { 1: 75, 2: 100, 3: 150, 4: 150 };

export const canEnforceFollowOn = (score: ScoreState) => score.matchDays !== null && score.innings === 2
  && awaitingInnings(score) && -battingLead(score) >= FOLLOW_ON_LEAD[score.matchDays];
