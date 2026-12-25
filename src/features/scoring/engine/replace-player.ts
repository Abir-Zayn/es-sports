import { t } from '@/i18n';

import type { MatchSetup, ScoreState, ScorerPlayer, TeamCode } from '../types';
import { countOver } from './match-days';
import { availableBatters, bowledIn, bowlerQuota, fielders, noOneLeftToBat } from './score-delivery';

/** Squad players who are not playing and have not been replaced, so they can come on. */
export const benchPlayers = (setup: MatchSetup, score: ScoreState, team: TeamCode): ScorerPlayer[] =>
  setup.teams[team].players.filter((p) => !score.playingXi[team].includes(p.id) && !score.replaced.includes(p.id));

/** A bench player takes the place of someone in the playing side, who takes no further part. */
const bringOn = (score: ScoreState, team: TeamCode, outId: string, inId: string): ScoreState => ({
  ...score, replaced: [...score.replaced, outId],
  playingXi: { ...score.playingXi, [team]: score.playingXi[team].map((id) => (id === outId ? inId : id)) },
});

/**
 * An injured batter leaves the crease. It is not a wicket and their runs stay. A teammate still to bat may take the
 * end, and then the injured batter may come back later; a bench player instead replaces them for good. With nobody
 * left to come in (`incoming` is null) the innings ends.
 */
export function replaceBatter(score: ScoreState, outId: string, incoming: ScorerPlayer | null): ScoreState {
  if (score.complete || ![score.strikerId, score.nonStrikerId].includes(outId)) throw new Error(t('scoring.errors.replaceAtCrease'));
  const batters = { ...score.batters, [outId]: { ...score.batters[outId], retired: true } };
  if (!incoming) {
    if (!noOneLeftToBat(score)) throw new Error(t('scoring.errors.chooseReplacement'));
    const closed = { ...score, batters, allOut: true, complete: true, awaitingBowler: false };
    return score.balls % 6 === 0 ? closed : countOver(closed);
  }
  const known = score.batters[incoming.id];
  if (known ? !availableBatters(score).some((b) => b.id === incoming.id) : score.replaced.includes(incoming.id)) {
    throw new Error(t('scoring.errors.chooseReplacement'));
  }
  batters[incoming.id] = known ? { ...known, retired: false } : { ...incoming, runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
  const base = known ? score : bringOn(score, score.battingTeam, outId, incoming.id);
  return { ...base, batters, ...(score.strikerId === outId ? { strikerId: incoming.id } : { nonStrikerId: incoming.id }) };
}

/**
 * Who in the playing side may finish the over: nobody who bowled in it or in the one before, and only with enough
 * overs left. Each rule gives way when nobody else is left, so a small side can always go on.
 */
export function overFinishers(score: ScoreState) {
  const others = fielders(score).filter((b) => b.id !== score.bowlerId);
  const now = new Set(score.currentOver.map((d) => d.bowlerId));
  const fresh = others.filter((b) => !now.has(b.id));
  const rested = fresh.filter((b) => !bowledIn(score.lastOver).has(b.id));
  const pool = [rested, fresh, others].find((list) => list.length > 0) ?? [];
  const room = pool.filter((b) => b.balls + 6 - (score.balls % 6) <= bowlerQuota(score));
  return room.length > 0 ? room : pool;
}

/** Another bowler takes over in the middle of an over. Each keeps the balls they bowled. */
export function changeBowler(score: ScoreState, id: string): ScoreState {
  if (score.complete || score.awaitingBowler || !overFinishers(score).some((b) => b.id === id)) {
    throw new Error(t('scoring.errors.chooseEligibleBowler'));
  }
  return { ...score, bowlerId: id };
}

/** An injured bowler is replaced for good by a bench player, who finishes the over. */
export function replaceBowler(score: ScoreState, outId: string, incoming: ScorerPlayer | null): ScoreState {
  if (score.complete || score.awaitingBowler || outId !== score.bowlerId || !incoming
      || score.bowlers[incoming.id] || score.replaced.includes(incoming.id)) {
    throw new Error(t('scoring.errors.chooseReplacement'));
  }
  return {
    ...bringOn(score, score.bowlingTeam, outId, incoming.id), bowlerId: incoming.id,
    bowlers: { ...score.bowlers, [incoming.id]: { ...incoming, balls: 0, runs: 0, wickets: 0, maidens: 0 } },
  };
}
