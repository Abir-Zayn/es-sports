import { supabase } from '@/lib/supabase';

import { watchMatchesRealtime } from '../matches-channel';
import { fetchMatches, matchRowToFixture, type RawMatchRow } from '../matches-repository';

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    channel: jest.fn(),
    removeChannel: jest.fn(),
  },
}));

describe('matches repository & mapping', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const sampleCompletedRow: RawMatchRow = {
    id: 'match-real-1',
    title: 'Halishahar Strikers vs Agrabad Tigers',
    status: 'completed',
    scheduled_at: '2026-11-01T10:00:00Z',
    started_at: '2026-11-01T10:05:00Z',
    completed_at: '2026-11-01T11:45:00Z',
    team_a_name: 'Halishahar Strikers',
    team_a_short: 'HSS',
    team_a_tone: 'blue',
    team_a_runs: 165,
    team_a_wickets: 4,
    team_a_balls: 120,
    team_b_name: 'Agrabad Tigers',
    team_b_short: 'AGT',
    team_b_tone: 'yellow',
    team_b_runs: 140,
    team_b_wickets: 8,
    team_b_balls: 120,
    overs_limit: 20,
    winner_side: 'a',
    result_summary: 'Halishahar Strikers won by 25 runs',
    created_at: '2026-11-01T09:00:00Z',
  };

  /** A reads chain that records the status filter it was given and resolves to `result`. */
  const stubRead = (result: { data: RawMatchRow[] | null; error: { message: string } | null }) => {
    const filters = { eq: jest.fn(), in: jest.fn() };
    const chain = { order: jest.fn().mockReturnValue({ limit: jest.fn().mockResolvedValue(result) }) };
    filters.eq.mockReturnValue(chain);
    filters.in.mockReturnValue(chain);
    jest.mocked(supabase.from).mockReturnValue({ select: jest.fn().mockReturnValue(filters) } as never);
    return filters;
  };

  it('maps a completed match row into a result fixture with scores, logos and result note', () => {
    const fixture = matchRowToFixture({
      ...sampleCompletedRow,
      team_a_image_url: 'https://example.com/hss.png',
      team_b_image_url: 'https://example.com/agt.png',
    });
    expect(fixture.id).toBe('match-real-1');
    expect(fixture.state).toBe('result');
    expect(fixture.sides[0].team.name).toBe('Halishahar Strikers');
    expect(fixture.sides[0].team.avatarUri).toBe('https://example.com/hss.png');
    expect(fixture.sides[0].score).toBe('165/4');
    expect(fixture.sides[0].overs).toBe('20');
    expect(fixture.sides[0].emphasised).toBe(true);

    expect(fixture.sides[1].team.name).toBe('Agrabad Tigers');
    expect(fixture.sides[1].team.avatarUri).toBe('https://example.com/agt.png');
    expect(fixture.sides[1].score).toBe('140/8');
    expect(fixture.sides[1].overs).toBe('20');
    expect(fixture.sides[1].emphasised).toBe(false);

    expect(fixture.note).toBe('Halishahar Strikers won by 25 runs');
  });

  it('maps a scheduled match row into an upcoming fixture', () => {
    const scheduledRow: RawMatchRow = {
      ...sampleCompletedRow,
      id: 'match-real-2',
      status: 'scheduled',
      completed_at: null,
      team_a_runs: null,
      team_b_runs: null,
      winner_side: null,
      result_summary: null,
    };

    const fixture = matchRowToFixture(scheduledRow);
    expect(fixture.id).toBe('match-real-2');
    expect(fixture.state).toBe('upcoming');
    expect(fixture.sides[0].score).toBe('');
    expect(fixture.sides[1].score).toBe('');
    expect(fixture.note).toBe('Halishahar Strikers vs Agrabad Tigers');
  });

  it('maps a forfeited match row into a forfeited fixture: no winner, no scores, no result note', () => {
    const fixture = matchRowToFixture({
      ...sampleCompletedRow,
      id: 'match-real-3',
      status: 'forfeited',
      completed_at: null,
      winner_side: null,
      result_summary: null,
      team_b_runs: null,
      team_b_wickets: null,
      team_b_balls: null,
    });

    expect(fixture.state).toBe('forfeited');
    expect(fixture.note).toBe('Forfeited (No winner)');
    expect(fixture.sides.map((side) => [side.score, side.overs, side.emphasised]))
      .toEqual([['', undefined, false], ['', undefined, false]]);
    // It is over, so it still dates and orders itself with the results.
    expect(fixture.date).toBe('2026-11-01');
    expect(fixture.completedAt).toBe('2026-11-01T10:00:00Z');
  });

  it('fetches real matches from supabase when available', async () => {
    stubRead({ data: [sampleCompletedRow], error: null });

    const matches = await fetchMatches('completed');
    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe('match-real-1');
    expect(matches[0].state).toBe('result');
  });

  it('asks for completed and forfeited matches together, so a forfeited match is never left out', async () => {
    const filters = stubRead({ data: [{ ...sampleCompletedRow, status: 'forfeited', winner_side: null }], error: null });

    const matches = await fetchMatches('completed');
    expect(filters.in).toHaveBeenCalledWith('status', ['completed', 'forfeited']);
    expect(filters.eq).not.toHaveBeenCalled();
    expect(matches[0].state).toBe('forfeited');
  });

  it('returns no matches, never samples, when supabase query returns empty', async () => {
    const filters = stubRead({ data: [], error: null });

    await expect(fetchMatches('upcoming')).resolves.toEqual([]);
    expect(filters.eq).toHaveBeenCalledWith('status', 'scheduled');
  });
});

describe('a failed matches read', () => {
  it('throws, so the screen shows its error state instead of an empty list', async () => {
    const chain = { order: jest.fn().mockReturnValue({ limit: jest.fn().mockResolvedValue({ data: null, error: { message: 'offline' } }) }) };
    jest.mocked(supabase.from).mockReturnValue({ select: () => ({ eq: () => chain, in: () => chain }) } as never);
    await expect(fetchMatches('completed')).rejects.toMatchObject({ message: 'offline' });
  });
});

describe('matches realtime channel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('subscribes to matches table changes and unsubscribes cleanly', () => {
    const mockHandlers: (() => void)[] = [];
    type ChannelMock = {
      on: (event: string, opts: unknown, handler: () => void) => ChannelMock;
      subscribe: (cb?: (status: string) => void) => ChannelMock;
    };
    const mockChannel: ChannelMock = {
      on: jest.fn((_event: string, _opts: unknown, handler: () => void) => {
        mockHandlers.push(handler);
        return mockChannel;
      }),
      subscribe: jest.fn((cb?: (status: string) => void) => {
        cb?.('SUBSCRIBED');
        return mockChannel;
      }),
    };

    jest.mocked(supabase.channel).mockReturnValue(mockChannel as never);
    const onChange = jest.fn();

    const unsubscribe = watchMatchesRealtime(onChange);
    expect(supabase.channel).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(supabase.removeChannel).toHaveBeenCalledWith(mockChannel);
  });
});
