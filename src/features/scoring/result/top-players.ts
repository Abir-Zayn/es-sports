import { getLocale, translate, type Locale } from '@/i18n';
import type { TeamInfo } from '@/types/cricket';

import { matchPerformances, topPerformers, type MatchPlayerLine } from '../engine/career-stats-rollup';
import { oversLabel } from '../engine/score-delivery';
import type { ScoreState } from '../types';

/** The player of the match of a finished match: name, score and team, with the award title. */
export type TopPlayer = { title: string; name: string; figure: string; team: TeamInfo; profileId: string | null };

const battingFigure = (p: MatchPlayerLine) => `${p.runs}${p.isNotOut ? '*' : ''} (${p.ballsFaced})`;
const bowlingFigure = (p: MatchPlayerLine) => `${p.wicketsTaken}/${p.runsConceded} (${oversLabel(p.ballsBowled)})`;

/** Only the player of the match (most impact points). Empty until the second innings is complete. */
export function topPlayersOf(score: ScoreState, locale: Locale = getLocale()): TopPlayer[] {
  const { mvp } = topPerformers(matchPerformances(score));
  if (!mvp) return [];
  // A wicket-taker is shown by their bowling, anyone else by their batting.
  const figure = mvp.ballsBowled > 0 && mvp.wicketsTaken > 0 ? bowlingFigure(mvp) : battingFigure(mvp);
  return [{ title: translate(locale, 'scoring.result.mvp'), name: mvp.playerName, figure, team: score.teams[mvp.team], profileId: mvp.profileId }];
}
