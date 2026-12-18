import type { FallOfWicket, Partnership } from '@/features/match/types';
import { inningsDeliveries } from '@/features/match/utils/over-rows';
import { inningsScorecard } from '@/features/match/utils/scorecard-rows';
import type { Locale } from '@/i18n';

import { auditToOp } from '../data/event-rows';
import type { BallEventRow } from '../data/types';
import type { AuditEvent } from '../session-reducer';
import type { InningsNumber, MatchSetup, ScoreState } from '../types';
import { inningsSides, type InningsSide } from './innings-sides';

/** A point on the worm: legal balls bowled and the total at that ball. */
export type WormPoint = { balls: number; runs: number };

/** What the summary tab draws for one innings. */
export type SummaryInnings = {
  side: InningsSide;
  worm: WormPoint[];
  /** The worm points where a wicket fell. */
  wicketPoints: WormPoint[];
  fall: FallOfWicket[];
  partnerships: Partnership[];
};

/** The scorer's log as the saved ball rows it stands for. An undo drops the delivery it undid and everything after it. */
export function auditRows(audit: readonly AuditEvent[]): BallEventRow[] {
  const rows: BallEventRow[] = [];
  for (const event of audit) {
    const op = auditToOp('', event);
    if (op?.kind === 'insert') {
      rows.push({
        striker_key: null, non_striker_key: null, bowler_key: null, delivery_kind: null, runs: null, total_runs: null,
        is_legal: null, dismissal: null, out_key: null, next_batter_key: null, fielder_key: null, angle: null,
        ...op.row, seq: rows.length, voided_at: null,
      });
    } else if (op?.kind === 'void') {
      const at = rows.findIndex((r) => r.id === op.fromId);
      if (at >= 0) rows.splice(at);
    }
  }
  return rows;
}

const wormOf = (rows: readonly BallEventRow[], innings: InningsNumber) => {
  const worm: WormPoint[] = [{ balls: 0, runs: 0 }];
  const wicketPoints: WormPoint[] = [];
  let balls = 0;
  let runs = 0;
  for (const r of inningsDeliveries(rows, innings)) {
    balls += Number(!!r.is_legal);
    runs += r.total_runs ?? 0;
    worm.push({ balls, runs });
    if (r.delivery_kind === 'wicket') wicketPoints.push({ balls, runs });
  }
  return { worm, wicketPoints };
};

/** Every innings of the match, oldest first, with its worm, fall of wickets and partnerships. */
export function summaryInnings(score: ScoreState, setup: MatchSetup, audit: readonly AuditEvent[], locale: Locale): SummaryInnings[] {
  const rows = auditRows(audit);
  const players = [...setup.teams.KK.players, ...setup.teams.CS.players];
  const nameOf = (key: string | null) => players.find((p) => p.id === key)?.name ?? '';
  return inningsSides(score).map((side, i) => {
    const innings = (i + 1) as InningsNumber;
    const card = inningsScorecard({
      rows, innings, nth: side.nth, declared: side.declared, team: score.teams[side.code], battingSide: [], nameOf, inProgress: false, locale,
    });
    return { side, ...wormOf(rows, innings), fall: card.fallOfWickets, partnerships: card.partnerships };
  });
}

/** Innings in twos, as each comparison sets one side against the other: 1st v 2nd, then 3rd v 4th in a Test. */
export const inningsPairs = <T>(list: readonly T[]): T[][] =>
  list.reduce<T[][]>((pairs, item, i) => (i % 2 === 0 ? [...pairs, [item]] : [...pairs.slice(0, -1), [...pairs[pairs.length - 1], item]]), []);
