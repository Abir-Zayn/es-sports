import { Share } from 'react-native';

import type { Fixture } from '@/types/cricket';

import { sampleLiveView } from '../__fixtures__/sample-live-view';
import { seedEvents, seedMatch, seedPlayers } from '../__fixtures__/seed-match';
import { buildLiveView } from '../utils/build-live-view';
import { fixtureShareMessage, matchShareMessage, shareMatch } from '../utils/share-match';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const ID = 'a1b2c3d4-0000-4000-8000-000000000001';
const firstLine = (text: string) => text.split('\n')[0];
const completed = buildLiveView(seedMatch, seedPlayers, seedEvents, 'en');
const scheduled = (extra: object) => buildLiveView(
  { ...seedMatch, status: 'scheduled', toss_winner_side: null, toss_decision: null, started_at: null, completed_at: null, result_type: null, ...extra },
  seedPlayers, [], 'en');

describe('what a shared match says', () => {
  it('says the first team won, and by how much', () => {
    const text = matchShareMessage(ID, completed, 'en');
    expect(firstLine(text)).toBe('Halishahar Strikers won against Agrabad Tigers by 12 runs');
    expect(text).toContain(`https://essportsbd.com/match/${ID}`);
    // Set up on this phone and not saved yet, so nobody else can open it.
    expect(matchShareMessage('friendly-1', completed, 'en')).toMatch(/essportsbd\.com$/);
  });

  it('says the first team lost, by wickets', () => {
    const lost = (margin: number) => firstLine(matchShareMessage(ID, { ...completed, outcome: { type: 'wickets', winner: 1, margin } }, 'en'));
    expect(lost(3)).toBe('Halishahar Strikers lost to Agrabad Tigers by 3 wickets');
    expect(lost(1)).toBe('Halishahar Strikers lost to Agrabad Tigers by 1 wicket');
  });

  it('names no winner for a tie or a forfeited match', () => {
    const tie = matchShareMessage(ID, { ...completed, summary: 'Match tied', outcome: { type: 'tie', winner: null, margin: null } }, 'en');
    expect(firstLine(tie)).toBe('Halishahar Strikers vs Agrabad Tigers: Match tied');
    const forfeited = buildLiveView({ ...seedMatch, status: 'forfeited', completed_at: null, result_type: null }, seedPlayers, seedEvents, 'en');
    expect(firstLine(matchShareMessage(ID, forfeited, 'en'))).toBe('Halishahar Strikers vs Agrabad Tigers: Forfeited (No winner)');
  });

  it('gives both current scores and the chase of a live match', () => {
    const view = sampleLiveView();
    const text = matchShareMessage(ID, view, 'en');
    expect(firstLine(text)).toBe(`${view.sides[0].team.name} vs ${view.sides[1].team.name} is currently live`);
    for (const side of view.sides) expect(text).toContain(`${side.team.name}: ${side.score}`);
    expect(text).toContain(view.summary);
    expect(matchShareMessage(ID, { ...view, requiredRunRate: null }, 'en')).not.toContain(view.summary);
  });

  it('uses the ground date and time of a tournament match', () => {
    const view = scheduled({ scheduled_at: null, tournament_fixtures: [{ match_date: '2027-01-01', start_min: 990 }] });
    expect(firstLine(matchShareMessage(ID, view, 'en'))).toBe('Halishahar Strikers is facing Agrabad Tigers on Fri, 1 Jan 2027 at 4:30 PM');
  });

  it('never makes up a date when none was set', () => {
    expect(firstLine(matchShareMessage(ID, scheduled({}), 'en'))).toBe('Halishahar Strikers is facing Agrabad Tigers soon');
  });

  it('shares a fixture that has no match page yet', () => {
    const side = (name: string) => ({ team: { name, short: name, tone: 'blue' as const }, score: '', emphasised: true });
    const fixture: Fixture = { id: 'f', state: 'upcoming', title: 'Match 1', date: '2027-01-01', day: 'Fri, 1 Jan', time: '9:00 AM', sides: [side('Alpha'), side('Bravo')], note: '' };
    expect(firstLine(fixtureShareMessage(fixture, 'en'))).toBe('Alpha is facing Bravo on Fri, 1 Jan 2027 at 9:00 AM');
    expect(fixtureShareMessage(fixture, 'bn')).not.toMatch(/\{\{/);
  });
});

it('opens one share sheet for a double tap, and can share again afterwards', async () => {
  const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  await Promise.all([shareMatch(ID, completed), shareMatch(ID, completed)]);
  expect(share).toHaveBeenCalledTimes(1);
  await shareMatch(ID, completed);
  expect(share).toHaveBeenCalledTimes(2);
  share.mockRestore();
});
