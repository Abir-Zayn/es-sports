import { TestScorer } from '../../__fixtures__/test-match';
import { auditToOp } from '../../data/event-rows';
import { computeResult } from '../../data/match-result';
import { replayEvents } from '../../data/replay';
import type { BallEventRow } from '../../data/types';
import { topPlayersOf } from '../../result/top-players';
import { standingText } from '../../result/standing';
import { newSession } from '../../session-reducer';
import { matchPerformances } from '../career-stats-rollup';
import { sideScoreText } from '../innings-list';
import { ballsLeft } from '../match-days';
import { awaitingInnings, canEnforceFollowOn } from '../match-outcome';

/** Saves every event and replays it, as opening the match on another phone does. */
function replayed(scorer: TestScorer) {
  const rows: BallEventRow[] = [];
  for (const op of scorer.session.audit.flatMap((event) => auditToOp('m', event) ?? [])) {
    if (op.kind === 'insert') rows.push({ ...op.row, seq: rows.length + 1, voided_at: null } as BallEventRow);
    if (op.kind === 'void') { const from = rows.findIndex((row) => row.id === op.fromId); rows.slice(from).forEach((row) => { row.voided_at = 'now'; }); }
  }
  return replayEvents(newSession(scorer.session.setup), rows).score;
}

describe('a Test match', () => {
  it('is won by wickets after four innings, the last one chasing what is left', () => {
    const match = new TestScorer().start('KK').runs(4, 4, 2).allOut(); // Kings 10
    expect(match.score).toMatchObject({ complete: true, target: null });
    expect(awaitingInnings(match.score)).toBe(true);
    match.start('CS').runs(6, 6, 2).allOut(); // Strikers 14
    expect(standingText(match.score, 'en')).toBe('Strikers lead by 4 runs');
    match.start('KK').runs(6, 1).allOut(); // Kings 10 & 7
    match.start('CS');
    expect(match.score).toMatchObject({ innings: 4, target: 4 });
    match.runs(4);
    expect(computeResult(match.score)).toMatchObject({
      winner_side: 'b', result_type: 'wickets', result_margin: 3, result_summary: 'Strikers won by 3 wickets',
      team_a_runs: 17, team_a_wickets: 6, team_b_runs: 18, team_b_wickets: 3,
    });
    expect(sideScoreText(match.score, 'KK')).toBe('10 & 7');
    expect(sideScoreText(match.score, 'CS')).toBe('14 & 4/0');
    expect(replayed(match)).toEqual(match.score);
  });

  it('is won by runs, or tied, when the last innings ends short or level', () => {
    const upToChase = () => new TestScorer().start('KK').runs(6, 4).allOut().start('CS').runs(4).allOut().start('KK').runs(2).allOut().start('CS');
    expect(computeResult(upToChase().runs(2, 2).allOut().score)).toMatchObject({ winner_side: 'a', result_type: 'runs', result_margin: 4 });
    expect(computeResult(upToChase().runs(6, 2).allOut().score)).toMatchObject({ winner_side: null, result_type: 'tie', result_margin: null });
  });

  it('lets the side ahead enforce the follow-on and win by an innings', () => {
    const match = new TestScorer({ oversLimit: 30 }).start('KK').overs(3, 6).do({ type: 'declare' });
    expect(sideScoreText(match.score, 'KK')).toBe('108/0d');
    match.start('CS').runs(6).allOut();
    expect(canEnforceFollowOn(match.score)).toBe(true); // 102 ahead, and a two-day Test needs 100.
    match.start('CS');
    expect(match.score).toMatchObject({ innings: 3, battingTeam: 'CS', target: null });
    match.runs(2).allOut();
    expect(computeResult(match.score)).toMatchObject({
      winner_side: 'a', result_type: 'innings', result_margin: 100, result_summary: 'Kings won by an innings and 100 runs',
    });
    expect(replayed(match)).toEqual(match.score);
  });

  it('keeps the turns when the lead is too small for a follow-on', () => {
    const match = new TestScorer().start('KK').runs(6).allOut().start('CS').allOut();
    expect(canEnforceFollowOn(match.score)).toBe(false);
    expect(() => match.start('CS')).toThrow();
  });

  it('ends each day after its overs and is drawn when the last one ends', () => {
    const match = new TestScorer({ oversLimit: 3 }).start('KK').overs(2);
    expect(match.score).toMatchObject({ day: 1, dayOvers: 2 });
    expect(ballsLeft(match.score)).toBe(24);
    match.overs(1);
    expect(match.score).toMatchObject({ day: 2, dayOvers: 0, complete: false, awaitingBowler: true });
    expect(computeResult(match.score)).toBeNull();
    match.overs(3);
    expect(match.score).toMatchObject({ timeUp: true, complete: true, awaitingBowler: false });
    expect(computeResult(match.score)).toMatchObject({ result_type: 'draw', winner_side: null, result_margin: null, result_summary: 'Match drawn' });
    expect(replayed(match)).toEqual(match.score);
    // Undoing the last ball brings the match back to life.
    match.do({ type: 'undo' });
    expect(match.score).toMatchObject({ timeUp: false, complete: false, dayOvers: 2 });
    expect(replayed(match)).toEqual(match.score);
  });

  it('stops a day early, counts a part over when an innings ends, and undoes either', () => {
    const match = new TestScorer().start('KK').runs(1, 1).do({ type: 'stumps' });
    expect(match.score).toMatchObject({ day: 2, dayOvers: 0, balls: 2 });
    match.do({ type: 'undo' });
    expect(match.score).toMatchObject({ day: 1, balls: 2 });
    match.do({ type: 'declare' });
    expect(match.score).toMatchObject({ complete: true, declared: true, dayOvers: 1 });
    expect(ballsLeft(match.score)).toBe(19 * 6);
    match.do({ type: 'undo' });
    expect(match.score).toMatchObject({ complete: false, declared: false, dayOvers: 0 });
    expect(replayed(match)).toEqual(match.score);
    // Ending the last day between two innings is a draw as well.
    match.allOut().do({ type: 'stumps' }).do({ type: 'stumps' });
    expect(computeResult(match.score)).toMatchObject({ result_type: 'draw' });
  });

  it('cannot be declared in the fourth innings, has no free hit, and days mean nothing in other matches', () => {
    const match = new TestScorer().start('KK').ball({ kind: 'no-ball', runs: 0 });
    expect(match.score.freeHit).toBe(false);
    match.allOut().start('CS').allOut().start('KK').allOut().start('CS');
    expect(() => match.do({ type: 'declare' })).toThrow('This innings cannot be declared.');
    const friendly = new TestScorer({ matchDays: null }).start('KK');
    expect(() => friendly.do({ type: 'stumps' })).toThrow('There is no day of play to end.');
  });

  it('picks the player of the match over both innings', () => {
    const match = new TestScorer().start('KK').runs(6, 4).allOut().start('CS').runs(2).allOut().start('KK').runs(6, 6).allOut().start('CS').allOut();
    const a1 = matchPerformances(match.score).find((line) => line.playerId === 'a1');
    expect(a1).toMatchObject({ runs: 22, ballsFaced: 6, batted: true });
    // A wicket is worth twenty points: a4 took six of them.
    expect(topPlayersOf(match.score, 'en')).toMatchObject([{ name: 'A4 Player', figure: '0 runs · 6 wickets' }]);
  });
});
