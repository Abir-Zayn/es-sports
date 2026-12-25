import { t } from '@/i18n';

import type { Delivery, DeliveryInput, OverResult, ScoreState } from '../types';
import { countOver } from './match-days';

export const oversLabel = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;
export const bowlerQuota = (score: ScoreState) => (score.oversPerBowler ?? Infinity) * 6;

/** Everyone who bowled part of an over; more than one when the bowler was changed in it. */
export const bowledIn = (over: OverResult | null) => new Set(over ? [over.bowlerId, ...over.deliveries.map((d) => d.bowlerId)] : []);

/** The fielding side now, without anyone a bench player has replaced. */
export const fielders = (score: ScoreState) => Object.values(score.bowlers).filter((b) => !score.replaced.includes(b.id));

/**
 * Who may bowl the next over: nobody who bowled in the last one, and only with a whole over left. If only the last
 * bowler is under the limit, it is waived so the innings can go on.
 */
export function eligibleBowlers(score: ScoreState) {
  const others = fielders(score).filter((b) => b.id !== score.lastOver?.bowlerId);
  const fresh = others.filter((b) => !bowledIn(score.lastOver).has(b.id));
  const rested = fresh.length > 0 ? fresh : others;
  const quota = bowlerQuota(score);
  const choices = [rested.filter((b) => b.balls + 6 <= quota), rested.filter((b) => b.balls < quota), rested];
  return choices.find((list) => list.length > 0) ?? [];
}

/** Batters who can come in next, anyone who retired hurt last. */
export const availableBatters = (score: ScoreState) => Object.values(score.batters)
  .filter((b) => !b.out && !score.replaced.includes(b.id) && b.id !== score.strikerId && b.id !== score.nonStrikerId)
  .sort((a, b) => Number(!!a.retired) - Number(!!b.retired));

/** Only batters who retired hurt are left, so the innings may end if none of them can bat. */
export const noOneLeftToBat = (score: ScoreState) => availableBatters(score).every((b) => b.retired);

/** Overs a bowler who has started still needs to reach the minimum. */
export const oversOwed = (score: ScoreState, bowler: { balls: number }) =>
  bowler.balls > 0 ? Math.max(0, (score.minOversPerBowler ?? 0) - Math.floor(bowler.balls / 6)) : 0;

/**
 * The eligible bowlers who can take the next over and still leave everyone who has bowled enough overs, never two in a
 * row, to reach the minimum. All of them when there is no minimum, or when nobody can keep it any more.
 */
export function bowlersKeepingMinimum(score: ScoreState) {
  const eligible = eligibleBowlers(score);
  const after = score.oversLimit - Math.floor(score.balls / 6) - 1;
  const fits = eligible.filter((next) => {
    const owed = Object.values(score.bowlers).map((b) => ({ id: b.id, overs: oversOwed(score, b.id === next.id ? { balls: b.balls + 6 } : b) }));
    return owed.reduce((sum, b) => sum + b.overs, 0) <= after
      && owed.every((b) => b.overs <= (b.id === next.id ? Math.floor(after / 2) : Math.ceil(after / 2)));
  });
  return fits.length > 0 ? fits : eligible;
}

/** Wickets that end an innings: one fewer than the side, as the last batter has no partner. */
export const allOutAt = (score: ScoreState) => Math.max(1, score.playingXi[score.battingTeam].length - 1);
export const swapEnds = (score: ScoreState): ScoreState => ({
  ...score, strikerId: score.nonStrikerId, nonStrikerId: score.strikerId,
});

/** A six off the bat is out under short pitch, unless a free hit protects the batter. */
export const sixIsOut = (score: ScoreState) => !!score.shortPitch && !score.freeHit;

export function chooseBowler(score: ScoreState, id: string): ScoreState {
  if (!score.awaitingBowler || score.complete || !eligibleBowlers(score).some((b) => b.id === id)) {
    throw new Error(t('scoring.errors.chooseEligibleBowler'));
  }
  return { ...score, bowlerId: id, awaitingBowler: false };
}

function validateWicket(score: ScoreState, input: DeliveryInput) {
  const { dismissal, outId, nextBatterId, fielderId, runs } = input;
  if (!dismissal || !outId || ![score.strikerId, score.nonStrikerId].includes(outId)) {
    throw new Error(t('scoring.errors.chooseDismissed'));
  }
  if ((outId !== score.strikerId || score.freeHit) && dismissal !== 'Run out') {
    throw new Error(t('scoring.errors.onlyRunOutAllowed'));
  }
  if (dismissal === 'Six out' && !sixIsOut(score)) throw new Error(t('scoring.errors.sixOutNotAllowed'));
  if (dismissal !== 'Run out' && runs !== 0) throw new Error(t('scoring.errors.onlyRunOutRuns'));
  if (['Caught', 'Stumped', 'Run out'].includes(dismissal) && !score.bowlers[fielderId ?? '']) {
    throw new Error(t('scoring.errors.chooseFielder'));
  }
  if (score.wickets < allOutAt(score) - 1
      && !(nextBatterId ? availableBatters(score).some((b) => b.id === nextBatterId) : noOneLeftToBat(score))) {
    throw new Error(t('scoring.errors.chooseNextBatter'));
  }
}

export function applyDelivery(score: ScoreState, input: DeliveryInput, id: string): ScoreState {
  if (score.complete || score.awaitingBowler) throw new Error(t('scoring.errors.completeStepFirst'));
  if (!Number.isInteger(input.runs) || input.runs < 0 || input.runs > 6) throw new Error(t('scoring.errors.validRunCount'));
  if (input.kind === 'dead') return score;
  if (input.kind === 'runs' && input.runs === 6 && sixIsOut(score)) throw new Error(t('scoring.errors.sixIsOut'));
  if (input.kind === 'wicket') validateWicket(score, input);
  if (['bye', 'leg-bye'].includes(input.kind) && input.runs === 0) throw new Error(t('scoring.errors.enterExtraRun'));
  const legal = input.kind !== 'wide' && input.kind !== 'no-ball';
  const penalty = legal ? 0 : 1;
  const total = input.runs + penalty;
  const batRuns = ['runs', 'no-ball', 'wicket'].includes(input.kind) ? input.runs : 0;
  const boundary = input.kind === 'runs' || input.kind === 'no-ball';
  const labels = { runs: String(input.runs), wide: 'Wd', 'no-ball': 'Nb', bye: 'B', 'leg-bye': 'Lb', wicket: 'W' };
  const delivery: Delivery = {
    ...input, id, total, legal, label: labels[input.kind],
    batterId: score.strikerId, bowlerId: score.bowlerId,
    ball: oversLabel(score.balls + (legal ? 1 : 0)),
  };
  const batter = score.batters[score.strikerId];
  const bowler = score.bowlers[score.bowlerId];
  const deliveries = [...score.currentOver, delivery];
  let next: ScoreState = {
    ...score, runs: score.runs + total, balls: score.balls + Number(legal),
    wickets: score.wickets + Number(input.kind === 'wicket'),
    // Tests have no free hits.
    freeHit: score.matchDays === null && (input.kind === 'no-ball' || (!legal && score.freeHit)),
    batters: { ...score.batters, [batter.id]: {
      // A no-ball is faced by the batter, but is not a legal ball in the over.
      ...batter, runs: batter.runs + batRuns, balls: batter.balls + Number(input.kind !== 'wide'),
      fours: batter.fours + Number(boundary && input.runs === 4), sixes: batter.sixes + Number(boundary && input.runs === 6),
    } },
    bowlers: { ...score.bowlers, [bowler.id]: {
      ...bowler, balls: bowler.balls + Number(legal),
      runs: bowler.runs + (input.kind === 'bye' || input.kind === 'leg-bye' ? 0 : total),
      wickets: bowler.wickets + Number(input.kind === 'wicket' && input.dismissal !== 'Run out'),
    } },
    currentOver: deliveries,
  };
  if (input.runs % 2 === 1) next = swapEnds(next);
  if (input.kind === 'wicket' && input.outId) {
    next.batters[input.outId] = { ...next.batters[input.outId], out: true };
    if (input.nextBatterId && next.wickets < allOutAt(score)) {
      next.batters[input.nextBatterId] = { ...next.batters[input.nextBatterId], retired: false };
      if (next.strikerId === input.outId) next.strikerId = input.nextBatterId;
      else next.nonStrikerId = input.nextBatterId;
    }
  }
  next.allOut = input.kind === 'wicket' && !input.nextBatterId && next.wickets < allOutAt(score);
  next.complete = next.wickets >= allOutAt(score) || next.allOut || (next.matchDays === null && next.balls >= next.oversLimit * 6) ||
    (next.target !== null && next.runs >= next.target);
  const overDone = legal && next.balls % 6 === 0;
  if (overDone) {
    next = swapEnds(next);
    // Byes and leg byes are not the bowler's runs, so they do not spoil a maiden.
    const conceded = deliveries.reduce((sum, d) => sum + (d.kind === 'bye' || d.kind === 'leg-bye' ? 0 : d.total), 0);
    // Nor is an over that two bowlers shared a maiden for either.
    if (conceded === 0 && deliveries.every((d) => d.bowlerId === score.bowlerId)) {
      const over = next.bowlers[score.bowlerId];
      next.bowlers = { ...next.bowlers, [over.id]: { ...over, maidens: over.maidens + 1 } };
    }
    next.lastOver = {
      number: next.balls / 6, runs: deliveries.reduce((sum, d) => sum + d.total, 0),
      deliveries, bowlerId: score.bowlerId,
    };
    next.currentOver = [];
    next.awaitingBowler = !next.complete;
  }
  return overDone || (next.complete && next.balls % 6 !== 0) ? countOver(next) : next;
}
