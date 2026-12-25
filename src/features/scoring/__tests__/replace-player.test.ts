import { initialSetup } from '../__fixtures__/test-setup';
import { auditToOp } from '../data/event-rows';
import { replayEvents } from '../data/replay';
import { matchPerformances } from '../engine/career-stats-rollup';
import { createInnings } from '../engine/create-innings';
import { matchOutcome } from '../engine/match-outcome';
import { benchPlayers, overFinishers } from '../engine/replace-player';
import { availableBatters, bowlersKeepingMinimum, eligibleBowlers, fielders } from '../engine/score-delivery';
import { auditRows } from '../result/summary-data';
import { newSession, scorerReducer, type ScorerAction, type ScorerSession } from '../session-reducer';
import type { MatchSetup } from '../types';
import { inningsScorecard } from '@/features/match/utils/scorecard-rows';
import { oversOf, partnershipOf } from '@/features/match/utils/over-rows';

let n = 0;
beforeEach(() => { n = 0; });
const id = () => `e${++n}`;
const setup: MatchSetup = { ...initialSetup, recordShots: false };
const play = (actions: ScorerAction[], from = newSession(setup)) => actions.reduce(scorerReducer, from);
const start = (): ScorerAction => ({ type: 'start', id: id() });
const runs = (...values: number[]): ScorerAction[] => values.map((r) => ({ type: 'delivery', input: { kind: 'runs', runs: r }, id: id() }));
const out = (outId: string, nextBatterId?: string): ScorerAction => ({ type: 'delivery', input: { kind: 'wicket', runs: 0, dismissal: 'Bowled', outId, nextBatterId }, id: id() });
const replace = (outId: string, inId: string | null): ScorerAction => ({ type: 'replace', outId, inId, id: id() });
const bowler = (playerId: string): ScorerAction => ({ type: 'bowler', playerId, id: id() });
const nameOf = (key: string | null) => [...setup.teams.KK.players, ...setup.teams.CS.players].find((p) => p.id === key)?.name ?? '?';
/** Saving then reopening the match must give the same score and playing sides. */
const reopens = (session: ScorerSession, from = setup) => {
  const again = replayEvents(newSession(from), auditRows(session.audit));
  expect(again.score).toEqual(session.score);
  expect(again.setup.playingXi).toEqual(session.setup.playingXi);
};
/** A friendly with this many a side and nobody on the bench. */
const small = (size: number): MatchSetup => ({ ...setup, playersPerSide: null, preset: true,
  teams: { KK: { ...setup.teams.KK, players: setup.teams.KK.players.slice(0, size) }, CS: { ...setup.teams.CS, players: setup.teams.CS.players.slice(0, size) } },
  playingXi: { KK: setup.playingXi.KK.slice(0, size), CS: setup.playingXi.CS.slice(0, size) }, bowlerId: 'CS-0' });

describe('an injured batter', () => {
  it('is replaced from the bench in the 2nd over: no wicket, runs kept, the new player bats on', () => {
    const session = play([start(), ...runs(4, 0, 0, 0, 0, 0), bowler('CS-9'), ...runs(0, 1), replace('KK-0', 'KK-11'), ...runs(2)]);
    const score = session.score!;
    expect([score.runs, score.wickets, score.balls]).toEqual([7, 0, 9]);
    expect([score.batters['KK-0'].runs, score.batters['KK-0'].out, score.batters['KK-0'].retired]).toEqual([4, false, true]);
    expect([score.strikerId, score.nonStrikerId].sort()).toEqual(['KK-1', 'KK-11']);
    expect(score.playingXi.KK).toContain('KK-11');
    expect(score.playingXi.KK).toHaveLength(11);
    // Gone for the match: not to bat again, and not back on the bench.
    expect(availableBatters(score).map((b) => b.id)).not.toContain('KK-0');
    expect(benchPlayers(session.setup, score, 'KK').map((p) => p.id)).toEqual(['KK-12', 'KK-13', 'KK-14', 'KK-15']);
    reopens(session);
  });

  it('may come back when a teammate, not a bench player, took the end', () => {
    const hurt = play([start(), ...runs(4), replace('KK-0', 'KK-2')]);
    expect(hurt.score!.playingXi).toEqual(setup.playingXi);
    expect(availableBatters(hurt.score!).at(-1)?.id).toBe('KK-0');
    const back = play([out('KK-2', 'KK-0'), ...runs(2)], hurt);
    expect(back.score!.batters['KK-0']).toMatchObject({ runs: 6, retired: false, out: false });
    reopens(back);
  });

  it('is undone on its own, with the playing side as before', () => {
    const before = play([start(), ...runs(4)]);
    const undone = play([replace('KK-0', 'KK-11'), { type: 'undo', id: id() }], before);
    expect(undone.score).toEqual(before.score);
    expect(undone.setup.playingXi).toEqual(setup.playingXi);
    expect(auditToOp('m', undone.audit.at(-1)!)).toMatchObject({ kind: 'void', fromId: 'e3' });
    reopens(undone);
  });

  it('ignores a second tap, and refuses someone already out or from the other side', () => {
    const once = play([start(), out('KK-0', 'KK-2'), replace('KK-1', 'KK-11')]);
    expect(play([replace('KK-1', 'KK-12')], once)).toBe(once);
    expect(() => play([replace('KK-2', 'KK-0')], once)).toThrow();
    expect(() => play([replace('KK-2', 'CS-12')], once)).toThrow();
  });

  it('ends the innings when nobody is left to bat, and never before', () => {
    const three = newSession(small(3));
    expect(() => play([start(), replace('KK-0', null)], three)).toThrow();
    const first = play([start(), ...runs(4), replace('KK-0', 'KK-2'), out('KK-2')], three);
    expect(first.score).toMatchObject({ complete: true, allOut: true, wickets: 1, runs: 4 });
    const chase = play([{ type: 'setup', value: { ...first.setup, strikerId: 'CS-0', nonStrikerId: 'CS-1', bowlerId: 'KK-0' } }, start(),
      out('CS-0', 'CS-2'), replace('CS-1', null)], first);
    expect(matchOutcome(chase.score!)).toEqual({ type: 'runs', winner: 'KK', margin: 4 });
  });

  it('is replaced for the next innings too, and both players have figures', () => {
    const short = { ...setup, oversLimit: 1 };
    const first = play([start(), ...runs(1), replace('KK-1', 'KK-11'), ...runs(0, 0, 0, 0, 0)], newSession(short));
    const next = createInnings({ ...first.setup, strikerId: 'CS-0', nonStrikerId: 'CS-1', bowlerId: 'KK-11' }, first.score!);
    expect(Object.keys(next.bowlers)).toContain('KK-11');
    expect(Object.keys(next.bowlers)).not.toContain('KK-1');
    expect(benchPlayers(first.setup, next, 'KK').map((p) => p.id)).not.toContain('KK-1');
    const done = play([{ type: 'setup', value: { ...first.setup, strikerId: 'CS-0', nonStrikerId: 'CS-1', bowlerId: 'KK-11' } }, start(), ...runs(2)], first);
    reopens(done, short);
    const lines = matchPerformances(done.score!);
    expect(lines.find((l) => l.playerId === 'KK-1')).toMatchObject({ batted: true, isNotOut: true });
    expect(lines.find((l) => l.playerId === 'KK-11')).toMatchObject({ batted: true, ballsBowled: 1 });
  });

  it('shows as retired hurt on the scorecard, with the stands split and no fall of wicket', () => {
    const session = play([start(), ...runs(4, 1), replace('KK-1', 'KK-11'), ...runs(2)]);
    const rows = auditRows(session.audit);
    const card = inningsScorecard({ rows, innings: 1, nth: 1, declared: false, team: setup.teams.KK.team, battingSide: [], nameOf, inProgress: true, locale: 'en' });
    expect(card.batters.map((b) => [b.name, b.how, b.notOut])).toEqual([
      ['Sabbir Ahmed', 'not out', true], ['Rakib Hasan', 'retired hurt', true], [nameOf('KK-11'), 'not out', true]]);
    expect(card.fallOfWickets).toEqual([]);
    expect(card.partnerships.map((p) => p.runs)).toEqual([5, 2]);
    expect(partnershipOf(rows, 1, 'en')).toBe('2 runs · 1 ball');
  });
});

describe('a bowler changed after 3 balls', () => {
  it('keeps those balls, and the new bowler finishes the over', () => {
    const session = play([start(), ...runs(0, 0, 0), bowler('CS-9'), ...runs(0, 0, 0)]);
    const score = session.score!;
    expect([score.bowlers['CS-10'].balls, score.bowlers['CS-9'].balls]).toEqual([3, 3]);
    // A shared over is nobody's maiden, and neither may bowl the next one.
    expect([score.bowlers['CS-10'].maidens, score.bowlers['CS-9'].maidens]).toEqual([0, 0]);
    expect(eligibleBowlers(score).map((b) => b.id)).not.toEqual(expect.arrayContaining(['CS-9']));
    expect(eligibleBowlers(score).map((b) => b.id)).not.toEqual(expect.arrayContaining(['CS-10']));
    expect(oversOf(auditRows(session.audit), 1, nameOf, false, 'en')[0].bowler).toBe('Nayeem Islam / Akib Javed');
    reopens(session);
  });

  it('is no maiden even with six dots after another bowler\'s wide, and names two bowlers who share a name', () => {
    const session = play([start(), { type: 'delivery', input: { kind: 'wide', runs: 1 }, id: id() }, bowler('CS-9'), ...runs(0, 0, 0, 0, 0, 0)]);
    const rows = auditRows(session.audit);
    const card = inningsScorecard({ rows, innings: 1, nth: 1, declared: false, team: setup.teams.KK.team, battingSide: [], nameOf, inProgress: true, locale: 'en' });
    expect(card.bowlers.map((b) => b.maidens)).toEqual([0, 0]);
    expect(session.score!.bowlers['CS-9'].maidens).toBe(0);
    expect(oversOf(rows, 1, () => 'Rafi', false, 'en')[0].bowler).toBe('Rafi / Rafi');
  });

  it('does not keep overs for a replaced bowler who still owed the minimum', () => {
    const start3 = newSession({ ...setup, oversLimit: 3, oversPerBowler: 2, minOversPerBowler: 2 });
    const score = play([start(), ...runs(0), replace('CS-10', 'CS-11'), ...runs(0, 0, 0, 0, 0), bowler('CS-9'), ...runs(0, 0, 0, 0, 0, 0)], start3).score!;
    // CS-11 owes two and CS-9 one with a single over left, so it cannot be kept; without CS-10 the sum is still right.
    expect(bowlersKeepingMinimum(score)).toEqual(eligibleBowlers(score));
    const kept = { ...score, bowlers: { ...score.bowlers, 'CS-9': { ...score.bowlers['CS-9'], balls: 12 }, 'CS-11': { ...score.bowlers['CS-11'], balls: 6 } } };
    expect(bowlersKeepingMinimum(kept).map((b) => b.id)).toEqual(['CS-11']);
  });

  it('is undone on its own', () => {
    const before = play([start(), ...runs(1, 0, 0)]);
    expect(play([bowler('CS-9'), { type: 'undo', id: id() }], before).score).toEqual(before.score);
  });

  it('offers nobody who bowled the last over or has no overs left, until there is no one else', () => {
    const score = play([start(), ...runs(0, 0, 0, 0, 0, 0), bowler('CS-9'), ...runs(0, 0, 0)]).score!;
    expect(overFinishers(score).map((b) => b.id)).not.toContain('CS-10');
    const tired = { ...score, bowlers: { ...score.bowlers, 'CS-8': { ...score.bowlers['CS-8'], balls: 24 } } };
    expect(overFinishers(tired).map((b) => b.id)).not.toContain('CS-8');
    const pair = play([start(), ...runs(0, 0, 0, 0, 0, 0), bowler('CS-1'), ...runs(0)], newSession(small(2))).score!;
    expect(overFinishers(pair).map((b) => b.id)).toEqual(['CS-0']);
  });

  it('can be replaced from the bench when injured, and does not bowl or field again', () => {
    const session = play([start(), ...runs(0, 0, 0), replace('CS-10', 'CS-11'), ...runs(1, 0, 0)]);
    const score = session.score!;
    expect(score.bowlers['CS-11']).toMatchObject({ balls: 3, runs: 1 });
    expect(score.playingXi.CS).toContain('CS-11');
    expect(fielders(score).map((b) => b.id)).not.toContain('CS-10');
    expect(eligibleBowlers(play([bowler('CS-9'), ...runs(0, 0, 0, 0, 0, 0)], session).score!).map((b) => b.id)).not.toContain('CS-10');
    expect(auditRows(session.audit).find((r) => r.kind === 'replace')).toMatchObject({ out_key: 'CS-10', bowler_key: 'CS-11', next_batter_key: null });
    reopens(session);
  });
});
