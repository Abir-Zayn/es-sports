import { sideOf } from '@/features/scoring/data/sides';
import type { BallEventRow, MatchRow, PlayerRow } from '@/features/scoring/data/types';
import { inningsList } from '@/features/scoring/engine/innings-list';
import type { InningsNumber, MatchSetup, ScoreState } from '@/features/scoring/types';
import { getLocale, type Locale } from '@/i18n';
import { inningsScorecard } from '@/features/scoring/result/scorecard-rows';

import type { Innings, MatchInfoData, OversData } from '../types';
import type { LiveStatus } from './live-view';
import { matchInfoOf, oversDataOf } from './match-details';

export type MatchCards = { innings: Innings[]; overs: OversData[]; info: MatchInfoData };

type Args = {
  match: MatchRow; players: PlayerRow[]; rows: readonly BallEventRow[]; setup: MatchSetup;
  score: ScoreState | null; status: LiveStatus; result: string | null; nameOf: (key: string | null) => string;
  locale?: Locale;
};

/** The Scorecard, Overs and Info tabs of a saved match, for every innings that has started. */
export function matchCardsOf({ match, players, rows, setup, score, status, result, nameOf, locale = getLocale() }: Args): MatchCards {
  const list = score ? inningsList(score) : [];
  const cards = list.map(({ team: code, declared }, index) => {
    const innings = (index + 1) as InningsNumber;
    // A Test names each team's own first and second innings; other matches have one each, named by the match.
    const earlier = setup.matchDays ? list.slice(0, index).filter((i) => i.team === code).length : index;
    const nth = earlier === 0 ? 1 : 2;
    const inProgress = status === 'live' && score?.innings === innings && !score.complete;
    const side = players.filter((p) => p.side === sideOf[code] && p.in_playing_xi).sort((x, y) => x.sort_order - y.sort_order);
    const team = setup.teams[code].team;
    return {
      innings: inningsScorecard({ rows, innings, nth, declared, team, battingSide: side, nameOf, inProgress, locale }),
      overs: oversDataOf(rows, innings, nth, team.name, nameOf, !inProgress, locale),
    };
  });
  return {
    innings: cards.map((c) => c.innings),
    overs: cards.map((c) => c.overs),
    info: matchInfoOf(match, players, setup, status, result, locale),
  };
}
