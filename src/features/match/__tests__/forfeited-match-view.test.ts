import { seedEvents as events, seedMatch as match, seedPlayers as players } from '../__fixtures__/seed-match';
import { buildLiveView } from '../utils/build-live-view';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

// The seed match finished with a result; a forfeited match is the same match with the result taken away.
const forfeited = { ...match, status: 'forfeited' as const, result_type: null };

describe('live view of a forfeited match', () => {
  const view = buildLiveView(forfeited, players, events);

  it('says forfeited with no winner, never a result or a live chase', () => {
    expect(view.header.status).toBe('forfeited');
    expect(view.summary).toBe('Forfeited (No winner)');
    expect(view.requiredRunRate).toBeNull();
    expect(view.topPlayers).toEqual([]);
  });

  it('keeps the balls that were bowled but no longer treats them as a result', () => {
    expect(view.sides.map((side) => side.score)).toEqual(['64/2', '52/4']);
    expect(view.sides.some((side) => side.batting)).toBe(false);
    expect(view.recentOvers[0].inProgress).toBeUndefined();
    expect(view.info.details.map((detail) => detail.value)).toContain('Forfeited');
    expect(view.info.details.map((detail) => detail.value)).not.toContain('Halishahar Strikers won by 12 runs');
  });

  it('is forfeited even when not a single ball was bowled', () => {
    const empty = buildLiveView(forfeited, players, []);
    expect(empty.header.status).toBe('forfeited');
    expect(empty.summary).toBe('Forfeited (No winner)');
    expect(empty.topPlayers).toEqual([]);
    expect(empty.crease).toBeNull();
  });
});
