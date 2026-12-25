import { seedEvents, seedMatch, seedPlayers } from '@/features/match/__fixtures__/seed-match';
import { buildLiveView } from '@/features/match/utils/build-live-view';

import { initialSetup } from '../__fixtures__/test-setup';
import { sessionResult, storedCallOff } from '../data/match-result';
import { newSession, scorerReducer, type ScorerAction } from '../session-reducer';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const setup = { ...initialSetup, recordShots: false };
const play = (actions: ScorerAction[], from = newSession(setup)) => actions.reduce(scorerReducer, from);
const ball = (id: string): ScorerAction => ({ type: 'delivery', input: { kind: 'runs', runs: 4 }, id });

describe('calling off a match', () => {
  it('can be a draw before the first ball, with no score for either side', () => {
    expect(sessionResult(play([{ type: 'call-off', winner: null }]))).toMatchObject({
      result_type: 'abandoned', winner_side: null, result_margin: null, team_a_runs: null, team_b_runs: null,
      result_summary: 'Match abandoned · Drawn',
    });
  });

  it('can give either side the win, and keeps the runs so far', () => {
    const session = play([{ type: 'start', id: 's' }, ball('b1'), { type: 'call-off', winner: 'CS' }]);
    expect(sessionResult(session)).toMatchObject({ result_type: 'awarded', winner_side: 'b', team_a_runs: 4, team_a_balls: 1, team_b_runs: null,
      result_summary: `Match abandoned · ${setup.teams.CS.team.name} awarded the win` });
  });

  it('stops scoring until it is resumed, and then carries on from the same ball', () => {
    const before = play([{ type: 'start', id: 's' }, ball('b1')]);
    const off = play([{ type: 'call-off', winner: null }], before);
    expect(play([ball('b2'), { type: 'undo', id: 'u' }, { type: 'call-off', winner: 'KK' }], off)).toEqual(off);
    const on = play([{ type: 'resume' }], off);
    expect(on).toEqual(before);
    expect(sessionResult(on)).toBeNull();
    expect(play([ball('b2')], on).score!.runs).toBe(8);
  });

  it('is read back from the stored match, and never from one played out', () => {
    const match = { status: 'completed' as const, winner_side: 'b' as const };
    expect(storedCallOff({ ...match, result_type: 'awarded' })).toEqual({ winner: 'CS' });
    expect(storedCallOff({ ...match, winner_side: null, result_type: 'abandoned' })).toEqual({ winner: null });
    expect(storedCallOff({ ...match, result_type: 'runs' })).toBeNull();
    expect(storedCallOff({ ...match, status: 'live', result_type: null })).toBeNull();
  });
});

describe('what spectators see', () => {
  const calledOff = { ...seedMatch, status: 'completed' as const, result_type: 'awarded' as const, winner_side: 'b' as const };

  it('names the side given the win, whatever the balls say', () => {
    const view = buildLiveView(calledOff, seedPlayers, seedEvents.slice(0, 5));
    expect(view.header.status).toBe('completed');
    expect(view.summary).toBe(`Match abandoned · ${seedMatch.team_b_name} awarded the win`);
    expect(view.outcome).toEqual({ type: 'awarded', winner: 1, margin: null });
    expect(view.requiredRunRate).toBeNull();
    expect(view.sides.some((side) => side.batting)).toBe(false);
  });

  it('says drawn when no ball was bowled', () => {
    const view = buildLiveView({ ...calledOff, result_type: 'abandoned', winner_side: null }, seedPlayers, []);
    expect(view.summary).toBe('Match abandoned · Drawn');
    expect(view.outcome).toEqual({ type: 'abandoned', winner: null, margin: null });
  });
});
