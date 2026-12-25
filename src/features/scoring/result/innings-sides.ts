import { translate, type Locale } from '@/i18n';

import { inningsList } from '../engine/innings-list';
import type { Batter, ScoreState, ShotRecord, TeamCode } from '../types';

/** One innings of a finished match: its score, the batters who batted, in order, and its recorded shots. */
export type InningsSide = {
  /** The side's code, followed by 2 for its second innings, so no two innings share an id. */
  id: string;
  code: TeamCode;
  /** The side's own first or second innings. */
  nth: 1 | 2;
  runs: number;
  wickets: number;
  balls: number;
  declared: boolean;
  batters: Batter[];
  shots: ShotRecord[];
};

/** A batter batted once they faced a ball, were out, or were at the crease when the innings ended. */
const batted = (batters: Record<string, Batter>, atCrease: string[]) =>
  Object.values(batters).filter((b) => b.balls > 0 || b.out || b.retired || atCrease.includes(b.id));

/** Every innings started, oldest first. */
export function inningsSides(score: ScoreState): InningsSide[] {
  const list = inningsList(score);
  return list.map(({ team, batters, atCrease, ...figures }, i) => {
    const nth = list.slice(0, i).some((earlier) => earlier.team === team) ? 2 : 1;
    return {
      id: nth === 1 ? team : `${team}2`, code: team, nth, runs: figures.runs, wickets: figures.wickets, balls: figures.balls,
      declared: figures.declared, batters: batted(batters, atCrease), shots: figures.shots,
    };
  });
}

/** "Kings", or "Kings · 2nd innings" once any side has batted twice. */
export const inningsTitle = (side: InningsSide, sides: readonly InningsSide[], team: string, locale: Locale) => (sides.length <= 2 ? team
  : translate(locale, side.nth === 1 ? 'match.scorecard.innings1Label' : 'match.scorecard.innings2Label', { team }));

export const inningsScore = ({ runs, wickets, declared }: Pick<InningsSide, 'runs' | 'wickets' | 'declared'>) =>
  `${runs}/${wickets}${declared ? 'd' : ''}`;
