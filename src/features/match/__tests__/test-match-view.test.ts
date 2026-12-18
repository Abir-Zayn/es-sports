import { toLiveMatch } from '@/features/home/data/home-repository';
import { matchRowToFixture, type RawMatchRow } from '@/features/matches/matches-repository';
import { TestScorer } from '@/features/scoring/__fixtures__/test-match';
import { auditToOp } from '@/features/scoring/data/event-rows';
import { buildMatchRows } from '@/features/scoring/data/match-rows';
import type { BallEventRow, MatchRow } from '@/features/scoring/data/types';
import { toHistory, type HistoryRow } from '@/features/team/data/team-history';

import { buildLiveView } from '../utils/build-live-view';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

/** What someone watching sees, built only from the rows the scorer saved. */
function watch(scorer: TestScorer, status: 'live' | 'completed' = 'live') {
  const { match, players } = buildMatchRows('m', 'friendly-m', scorer.session.setup, new Date('2026-12-16T09:00:00Z'));
  const rows: BallEventRow[] = [];
  for (const op of scorer.session.audit.flatMap((event) => auditToOp('m', event) ?? [])) {
    if (op.kind === 'insert') rows.push({ ...op.row, seq: rows.length + 1, voided_at: null } as BallEventRow);
    if (op.kind === 'angle') rows.filter((row) => row.id === op.id).forEach((row) => { row.angle = op.angle; });
  }
  const row = { ...match, status, venue: 'MA Aziz Stadium', tournament_id: null, created_by: 'u', completed_at: null, result_type: null, score_head: null } as MatchRow;
  return buildLiveView(row, players, rows, 'en');
}

describe('watching a Test match', () => {
  it('shows each side\'s innings together, the day and who leads', () => {
    const view = watch(new TestScorer().start('KK').runs(6, 4).allOut().start('CS').runs(6, 6).do({ type: 'declare' }).start('KK').runs(1));
    expect(view.header.label).toBe('TEST MATCH · 2 DAYS');
    expect(view.sides.map((side) => [side.score, side.overs])).toEqual([['10 & 1/0', '0.1 ov · batting'], ['12/0d', '']]);
    expect(view.summary).toBe('Day 1 of 2 · Strikers lead by 1 run');
    expect(view.requiredRunRate).toBeNull();
  });

  it('names the innings by team and keeps a scorecard and overs for each', () => {
    const view = watch(new TestScorer().start('KK').runs(6).allOut().start('CS').do({ type: 'declare' }).start('KK').runs(2).allOut().start('CS'));
    expect(view.innings.map((i) => [i.team.name, i.score, i.summary])).toEqual([
      ['Kings', '6/3', '0.4 ov · 1st innings'], ['Strikers', '0/0d', '0.0 ov · 1st innings'],
      ['Kings', '2/3', '0.4 ov · 2nd innings'], ['Strikers', '0/0', '0.0 ov · batting'],
    ]);
    expect(view.overs[2].inningsLabel).toBe('Kings · 2nd innings');
    expect(view.summary).toMatch(/^Strikers need 9 runs in \d+ balls$/);
    expect(view.info.details).toEqual(expect.arrayContaining([
      { label: 'Match', value: 'Test match' }, { label: 'Format', value: '2 days · 10 overs a day' }, { label: 'Venue', value: 'MA Aziz Stadium' },
    ]));
  });

  it('shows the same player once per innings on the shot map, under different ids', () => {
    const scorer = new TestScorer({ recordShots: true }).start('KK').runs(4).do({ type: 'shot', angle: 10 }).allOut().start('CS').allOut()
      .start('KK').runs(6).do({ type: 'shot', angle: 90 });
    expect(watch(scorer).wagonBatters.map((b) => [b.id, b.team?.key])).toEqual([['KK:a1', 'KK'], ['KK2:a1', 'KK']]);
  });
});

describe('a Test match in lists', () => {
  const row = {
    id: 'm', title: 'Test · Kings vs Strikers', status: 'completed', completed_at: '2026-12-16T10:00:00Z', created_at: '2026-12-15T10:00:00Z',
    team_a_name: 'Kings', team_a_short: 'KI', team_a_tone: 'blue', team_a_runs: 412, team_a_wickets: 16, team_a_balls: 900,
    team_b_name: 'Strikers', team_b_short: 'ST', team_b_tone: 'yellow', team_b_runs: 300, team_b_wickets: 12, team_b_balls: 700,
    overs_limit: 90, match_days: 3, winner_side: null, result_summary: 'Match drawn',
  } as RawMatchRow;

  it('shows only runs, as wickets and overs of two innings do not add up', () => {
    const fixture = matchRowToFixture(row, 'en');
    expect(fixture.sides.map((side) => [side.score, side.overs])).toEqual([['412', undefined], ['300', undefined]]);
    expect(fixture.note).toBe('Match drawn');
    const history = toHistory('t', 'Kings', [{ friendly: true, number: 0, stage: 'Friendly', match_date: '2026-12-16', home_team_id: 't', away_team_id: null,
      tournaments: null, home: null, away: null, match: row } as unknown as HistoryRow], 'en');
    expect(history.matches[0]).toMatchObject({ label: 'TEST · 16 DEC', scores: '412 · 300', result: 'T' });
  });

  it('is labelled on Home', () => {
    expect(toLiveMatch({ ...row, toss_winner_side: 'a', toss_decision: 'bat', team_a_runs: null, team_b_runs: null, tournaments: null } as never, 'en').label).toBe('TEST MATCH');
  });
});
