import type { DeliveryInput, MatchSetup, TeamCode } from '../types';
import { newSession, scorerReducer, type ScorerAction, type ScorerSession } from '../session-reducer';

type NewAction<T = ScorerAction> = T extends unknown ? Omit<T, 'id'> : never;

const players = (prefix: string) => [1, 2, 3, 4].map((n) => ({ id: `${prefix}${n}`, name: `${prefix.toUpperCase()}${n} Player`, role: 'All-rounder' }));

/** A four-a-side Test over two days of `oversLimit` overs: Kings (a1-a4) bat first against Strikers (b1-b4). */
export const testMatchSetup: MatchSetup = {
  title: 'Test · Kings vs Strikers', playersPerSide: null, preset: true, tossWinner: 'KK', decision: 'bat',
  teams: {
    KK: { team: { name: 'Kings', short: 'KI', tone: 'yellow' }, players: players('a') },
    CS: { team: { name: 'Strikers', short: 'ST', tone: 'blue' }, players: players('b') },
  },
  playingXi: { KK: ['a1', 'a2', 'a3', 'a4'], CS: ['b1', 'b2', 'b3', 'b4'] },
  strikerId: '', nonStrikerId: '', bowlerId: '', recordShots: false, oversLimit: 10, matchDays: 2,
};

/** Scores a Test through the real reducer, choosing a bowler whenever an over ends. */
export class TestScorer {
  session: ScorerSession;
  private n = 0;
  constructor(setup: Partial<MatchSetup> = {}) { this.session = newSession({ ...testMatchSetup, ...setup }); }
  get score() { if (!this.session.score) throw new Error('No innings yet'); return this.session.score; }
  do(action: NewAction) { this.session = scorerReducer(this.session, { ...action, id: `e${++this.n}` } as ScorerAction); return this; }

  start(batting: TeamCode) {
    const [bat, bowl] = batting === 'KK' ? ['a', 'b'] : ['b', 'a'];
    this.session = scorerReducer(this.session, { type: 'setup', value: { ...this.session.setup, strikerId: `${bat}1`, nonStrikerId: `${bat}2`, bowlerId: `${bowl}4` } });
    return this.do({ type: 'start' });
  }

  ball(input: DeliveryInput) {
    if (this.score.awaitingBowler) {
      const bowl = this.score.bowlingTeam === 'KK' ? 'a' : 'b';
      this.do({ type: 'bowler', playerId: this.score.bowlerId === `${bowl}4` ? `${bowl}3` : `${bowl}4` });
    }
    return this.do({ type: 'delivery', input });
  }

  runs(...all: number[]) { all.forEach((runs) => this.ball({ kind: 'runs', runs })); return this; }
  overs(count: number, runs = 0) { return this.runs(...Array<number>(count * 6).fill(runs)); }

  /** Bowls the batting side out: three wickets in a row in a side of four. */
  allOut() {
    const bat = this.score.battingTeam === 'KK' ? 'a' : 'b';
    for (const next of [`${bat}3`, `${bat}4`, undefined]) {
      this.ball({ kind: 'wicket', runs: 0, dismissal: 'Bowled', outId: this.score.strikerId, nextBatterId: next });
    }
    return this;
  }
}
