import { useEffect, useMemo } from 'react';

import { recordMatch, removeMatch } from '@/features/profile/career-ledger';

import { sessionResult } from './data/match-result';
import { sideOf } from './data/sides';
import { matchPerformances } from './engine/career-stats-rollup';
import { otherTeam } from '@/features/scoring/setup-defaults';
import type { ScorerSession } from './session-reducer';

/**
 * Feeds a finished match into players' careers once, and takes it back out if the final ball is undone. Tests stay out:
 * a career line is one innings a match, so two would be read as one long innings.
 */
export function useCareerRollup(session: ScorerSession, matchId: string): void {
  const { setup, score, calledOff } = session;
  const result = useMemo(() => sessionResult({ setup, score, calledOff }), [setup, score, calledOff]);
  useEffect(() => {
    if (!score || score.matchDays !== null) return;
    if (!result) {
      removeMatch(matchId);
      return;
    }
    const lines = matchPerformances(score, true).map(({ team, profileId, ...performance }) => ({
      profileId, performance, won: result.winner_side === sideOf[team], drawn: result.winner_side === null, opponent: score.teams[otherTeam(team)].name,
    }));
    recordMatch({ matchId, completedAt: new Date().toISOString(), lines });
  }, [result, score, matchId]);
}
