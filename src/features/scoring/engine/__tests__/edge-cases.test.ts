import { initialSetup } from '@/features/scoring/__fixtures__/test-setup';
import { newSession, scorerReducer } from '../../session-reducer';
import { createInnings } from '../create-innings';
import { applyDelivery, bowlersKeepingMinimum, chooseBowler, eligibleBowlers } from '../score-delivery';

describe('scoring boundaries', () => {
  it('rejects a caught dismissal on a free hit', () => {
    const score = { ...createInnings(initialSetup), freeHit: true };
    expect(() => applyDelivery(score, {
      kind: 'wicket', runs: 0, dismissal: 'Caught', outId: 'KK-0', nextBatterId: 'KK-2', fielderId: 'CS-1',
    }, 'caught')).toThrow();
  });

  it('allows a run out on a free hit', () => {
    const score = { ...createInnings(initialSetup), freeHit: true };
    const next = applyDelivery(score, {
      kind: 'wicket', runs: 0, dismissal: 'Run out', outId: 'KK-1', nextBatterId: 'KK-2', fielderId: 'CS-1',
    }, 'run-out');
    expect(next.wickets).toBe(1);
    expect(next.freeHit).toBe(false);
  });

  it('does not finish an over on a wide or no ball', () => {
    let score = createInnings(initialSetup);
    for (let i = 0; i < 5; i++) score = applyDelivery(score, { kind: 'runs', runs: 0 }, `dot-${i}`);
    score = applyDelivery(score, { kind: 'wide', runs: 0 }, 'wide');
    score = applyDelivery(score, { kind: 'no-ball', runs: 0 }, 'nb');
    expect(score.balls).toBe(5);
    expect(score.awaitingBowler).toBe(false);
    score = applyDelivery(score, { kind: 'runs', runs: 0 }, 'last');
    expect(score.awaitingBowler).toBe(true);
    expect(score.lastOver?.deliveries).toHaveLength(8);
  });

  it('ends an innings at ten wickets without requiring a replacement batter', () => {
    const score = { ...createInnings(initialSetup), wickets: 9 };
    const next = applyDelivery(score, { kind: 'wicket', runs: 0, dismissal: 'Bowled', outId: 'KK-0' }, 'last-wicket');
    expect(next.wickets).toBe(10);
    expect(next.complete).toBe(true);
    expect(next.awaitingBowler).toBe(false);
  });

  it('finishes the last over without asking for another bowler', () => {
    const score = { ...createInnings(initialSetup), balls: 119 };
    const next = applyDelivery(score, { kind: 'runs', runs: 0 }, 'last-ball');
    expect(next.complete).toBe(true);
    expect(next.awaitingBowler).toBe(false);
  });

  it('prevents selecting a bowler whose quota is exhausted', () => {
    const initial = createInnings(initialSetup);
    const score = { ...initial, awaitingBowler: true, bowlers: {
      ...initial.bowlers, 'CS-7': { ...initial.bowlers['CS-7'], balls: 24 },
    } };
    expect(() => chooseBowler(score, 'CS-7')).toThrow();
  });

  it('follows the limit a friendly set, or none, and waives it when nobody else can bowl', () => {
    const friendly = { ...initialSetup, playersPerSide: null, preset: true };
    const bowled = (oversPerBowler: number | null, balls: (id: string) => number) => {
      const score = createInnings({ ...friendly, oversPerBowler });
      return { ...score, awaitingBowler: true, bowlers: Object.fromEntries(Object.entries(score.bowlers).map(([id, b]) => [id, { ...b, balls: balls(id) }])) };
    };
    expect(chooseBowler(bowled(null, () => 60), 'CS-7').bowlerId).toBe('CS-7');
    expect(() => chooseBowler(bowled(1, (id) => (id === 'CS-7' ? 6 : 0)), 'CS-7')).toThrow();
    expect(chooseBowler(bowled(1, () => 6), 'CS-7').bowlerId).toBe('CS-7');
  });

  describe('a minimum number of overs per bowler', () => {
    /** An innings of `overs` where each bowler has bowled the given overs; `last` bowled the latest. */
    const at = (oversLimit: number, min: number | null, done: Record<string, number>, last: string) => {
      const score = createInnings({ ...initialSetup, oversLimit, minOversPerBowler: min });
      const total = Object.values(done).reduce((sum, n) => sum + n, 0);
      return { ...score, awaitingBowler: true, balls: total * 6, lastOver: { number: total, runs: 0, deliveries: [], bowlerId: last },
        bowlers: Object.fromEntries(Object.entries(score.bowlers).map(([id, b]) => [id, { ...b, balls: (done[id] ?? 0) * 6 }])) };
    };
    const ids = (score: ReturnType<typeof at>) => bowlersKeepingMinimum(score).map((b) => b.id).sort();

    it('raises the usual limit of a fifth, so five of twenty overs is possible', () => {
      expect(at(20, 5, {}, '').oversPerBowler).toBe(5);
      expect(at(20, 2, {}, '').oversPerBowler).toBe(4);
      expect(at(20, null, {}, '').oversPerBowler).toBe(4);
    });

    it('leaves the choice open while there is room, and to those who owe overs once there is not', () => {
      const open = at(20, 5, { 'CS-7': 1, 'CS-8': 1 }, 'CS-8');
      expect(ids(open)).toHaveLength(Object.keys(open.bowlers).length - 1);
      // Four have started and owe every over that is left, so a fifth bowler would leave one of them short.
      expect(ids(at(20, 5, { 'CS-7': 1, 'CS-8': 1, 'CS-9': 1, 'CS-10': 1 }, 'CS-10'))).toEqual(['CS-7', 'CS-8', 'CS-9']);
    });

    it('counts the rest over: nobody bowls two in a row to catch up', () => {
      // Three overs left and CS-7 owes two, so CS-7 must bowl now.
      expect(ids(at(6, 3, { 'CS-7': 1, 'CS-8': 2 }, 'CS-8'))).toEqual(['CS-7']);
    });

    it('never stops the innings when the minimum can no longer be kept, or is not set', () => {
      const late = at(6, 3, { 'CS-7': 1, 'CS-8': 2, 'CS-9': 2 }, 'CS-9');
      expect(ids(late)).toEqual(eligibleBowlers(late).map((b) => b.id).sort());
      const none = at(20, null, { 'CS-7': 1 }, 'CS-7');
      expect(ids(none)).toEqual(eligibleBowlers(none).map((b) => b.id).sort());
    });
  });

  it('records a shot direction for bat runs on a no ball', () => {
    let state = scorerReducer(newSession(initialSetup), { type: 'start', id: 'start' });
    state = scorerReducer(state, { type: 'delivery', id: 'nb', input: { kind: 'no-ball', runs: 4 } });
    expect(state.score?.runs).toBe(5);
    expect(state.score?.balls).toBe(0);
    expect(state.pendingShot?.runs).toBe(4);
  });
});
