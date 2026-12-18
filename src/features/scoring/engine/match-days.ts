import { t } from '@/i18n';

import type { ScoreState } from '../types';

/** Ends the day's play: the next day starts, or after the last one the match stops where it is. */
export function endDay(score: ScoreState): ScoreState {
  if (score.matchDays === null || score.timeUp) throw new Error(t('testMatch.errors.noDayToEnd'));
  return score.day < score.matchDays ? { ...score, day: score.day + 1, dayOvers: 0 }
    : { ...score, timeUp: true, complete: true, awaitingBowler: false };
}

/** Counts an over towards the day of a Test; the day's last over ends it. An over cut short by the innings ending counts. */
export function countOver(score: ScoreState): ScoreState {
  if (score.matchDays === null) return score;
  const next = { ...score, dayOvers: score.dayOvers + 1 };
  return next.dayOvers < next.oversLimit ? next : endDay(next);
}

/** The batting side closes its own innings. There is nothing to bat for after the fourth, so that one is played out. */
export function declareInnings(score: ScoreState): ScoreState {
  if (score.matchDays === null || score.innings === 4 || score.complete) throw new Error(t('testMatch.errors.cannotDeclare'));
  const closed = { ...score, declared: true, complete: true, awaitingBowler: false };
  return score.balls % 6 === 0 ? closed : countOver(closed);
}

/** Legal balls still to come: in this innings, or in a Test until the last day ends. */
export function ballsLeft(score: ScoreState): number {
  if (score.matchDays === null) return Math.max(0, score.oversLimit * 6 - score.balls);
  if (score.timeUp) return 0;
  const overs = (score.matchDays - score.day + 1) * score.oversLimit - score.dayOvers;
  return Math.max(0, overs * 6 - (score.complete ? 0 : score.balls % 6));
}
