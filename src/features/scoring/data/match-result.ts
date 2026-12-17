import { getLocale, translate, type Locale } from '@/i18n';

import { sideInnings } from '../engine/innings-list';
import { ballsLeft } from '../engine/match-days';
import { matchOutcome } from '../engine/match-outcome';
import type { ScoreState } from '../types';
import { sideOf, teamOf } from './sides';
import type { ResultUpdate, Side } from './types';

export type MatchResult = Omit<ResultUpdate, 'status' | 'completed_at'>;

/** The result to store for a finished match, or null while it is still on. The stored summary is always English. */
export function computeResult(score: ScoreState): MatchResult | null {
  const outcome = matchOutcome(score);
  if (!outcome) return null;
  const total = (side: Side) => sideInnings(score, teamOf(side)).reduce(
    (sum, innings) => ({ runs: sum.runs + innings.runs, wickets: sum.wickets + innings.wickets, balls: sum.balls + innings.balls }),
    { runs: 0, wickets: 0, balls: 0 },
  );
  const [a, b] = [total('a'), total('b')];
  return {
    team_a_runs: a.runs, team_a_wickets: a.wickets, team_a_balls: a.balls,
    team_b_runs: b.runs, team_b_wickets: b.wickets, team_b_balls: b.balls,
    winner_side: outcome.winner && sideOf[outcome.winner], result_type: outcome.type, result_margin: outcome.margin,
    result_summary: formatMatchResult(score, 'en') ?? '',
  };
}

/** The result in words, e.g. "Kings won by 6 wickets (10 balls left)", or null while the match is still on. */
export function formatMatchResult(score: ScoreState, locale: Locale = getLocale()): string | null {
  const outcome = matchOutcome(score);
  if (!outcome) return null;
  const { type, winner, margin } = outcome;
  if (winner === null || margin === null) return translate(locale, type === 'draw' ? 'testMatch.drawn' : 'matches.matchTied');
  const team = score.teams[winner].name;
  if (type === 'wickets') {
    const wicketsText = translate(locale, margin === 1 ? 'scoring.result.wicketOne' : 'scoring.result.wicketMany', { count: margin });
    const left = score.matchDays === null ? ballsLeft(score) : 0;
    const leftText = left > 0
      ? translate(locale, 'scoring.result.ballsLeftSuffix', { ballsText: translate(locale, left === 1 ? 'match.ballOne' : 'match.ballMany', { count: left }) })
      : '';
    return translate(locale, 'scoring.result.wonByWickets', { team, wicketsText, leftText });
  }
  const runsText = translate(locale, margin === 1 ? 'match.runOne' : 'match.runMany', { count: margin });
  return translate(locale, type === 'innings' ? 'testMatch.wonByInnings' : 'scoring.result.wonByRuns', { team, runsText });
}
