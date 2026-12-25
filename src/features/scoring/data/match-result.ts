import { getLocale, translate, type Locale } from '@/i18n';

import { sideInnings } from '../engine/innings-list';
import { ballsLeft } from '../engine/match-days';
import { matchOutcome } from '../engine/match-outcome';
import type { ScorerSession } from '../session-reducer';
import type { CalledOff, ScoreState, TeamCode } from '../types';
import { sideOf, teamOf } from './sides';
import type { MatchRow, ResultUpdate, Side } from './types';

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

/** A called-off match in words, e.g. "Match abandoned · Kings awarded the win". */
export function calledOffText({ winner }: CalledOff, teamName: (code: TeamCode) => string, locale: Locale = getLocale()): string {
  return winner === null ? translate(locale, 'scoring.callOff.drawn') : translate(locale, 'scoring.callOff.awarded', { team: teamName(winner) });
}

/** What to store for the session: how it was called off, or how it was played out. Null while it is on. */
export function sessionResult({ setup, score, calledOff }: Pick<ScorerSession, 'setup' | 'score' | 'calledOff'>): MatchResult | null {
  if (!calledOff) return score && computeResult(score);
  // A side that never batted has no score, rather than 0/0.
  const total = (side: Side) => {
    const played = score ? sideInnings(score, teamOf(side)) : [];
    const sum = (key: 'runs' | 'wickets' | 'balls') => (played.length ? played.reduce((all, innings) => all + innings[key], 0) : null);
    return { runs: sum('runs'), wickets: sum('wickets'), balls: sum('balls') };
  };
  const [a, b] = [total('a'), total('b')];
  return {
    team_a_runs: a.runs, team_a_wickets: a.wickets, team_a_balls: a.balls,
    team_b_runs: b.runs, team_b_wickets: b.wickets, team_b_balls: b.balls,
    winner_side: calledOff.winner && sideOf[calledOff.winner], result_type: calledOff.winner ? 'awarded' : 'abandoned', result_margin: null,
    result_summary: calledOffText(calledOff, (code) => setup.teams[code].team.name, 'en'),
  };
}

/** How a stored match was called off, or null when it was not. */
export function storedCallOff(match: Pick<MatchRow, 'status' | 'result_type' | 'winner_side'>): CalledOff | null {
  if (match.status !== 'completed') return null;
  if (match.result_type === 'abandoned') return { winner: null };
  return match.result_type === 'awarded' && match.winner_side ? { winner: teamOf(match.winner_side) } : null;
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
