import { act, renderHook } from '@testing-library/react-native';

import { resetOverlayTokens, useOverlayBroadcast, useOverlayPublisher, type ScorerOverlay } from '../server/scorer-overlay';

const mockBroadcast = jest.fn(async () => true);
const mockSave = jest.fn(async () => ({}));
const mockAdmin = jest.fn();
let mockTournamentId: string | null = 't-1';

jest.mock('@/lib/supabase', () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { tournament_id: mockTournamentId }, error: null }) }) }) }) },
}));
jest.mock('../server/stream-repository', () => ({
  broadcastOverlayRefresh: (...args: unknown[]) => mockBroadcast(...(args as [])),
  saveOverlayState: (...args: unknown[]) => mockSave(...(args as [])),
  fetchStreamAdmin: (...args: unknown[]) => mockAdmin(...args),
}));

const TOKEN = 'c'.repeat(48);
const admin = { overlayToken: TOKEN } as NonNullable<ScorerOverlay>['admin'];

beforeEach(() => {
  jest.clearAllMocks();
  resetOverlayTokens();
  mockTournamentId = 't-1';
  mockAdmin.mockResolvedValue(admin);
});

const flushPromises = () => act(async () => { await new Promise<void>((resolve) => { setImmediate(() => resolve()); }); });

describe('useOverlayBroadcast', () => {
  it('broadcasts once each time the outbox finishes sending', async () => {
    const { rerender } = await renderHook(({ pending }: { pending: number }) => useOverlayBroadcast('m-1', pending), { initialProps: { pending: 0 } });
    await rerender({ pending: 2 });
    await rerender({ pending: 1 });
    await flushPromises();
    expect(mockBroadcast).not.toHaveBeenCalled();
    await rerender({ pending: 0 });
    await flushPromises();
    expect(mockAdmin).toHaveBeenCalledWith('t-1', 'm-1');
    expect(mockBroadcast).toHaveBeenCalledTimes(1);
    expect(mockBroadcast).toHaveBeenCalledWith(TOKEN);
  });

  it('stays quiet for a friendly match', async () => {
    mockTournamentId = null;
    const { rerender } = await renderHook(({ pending }: { pending: number }) => useOverlayBroadcast('m-2', pending), { initialProps: { pending: 1 } });
    await rerender({ pending: 0 });
    await flushPromises();
    expect(mockBroadcast).not.toHaveBeenCalled();
  });
});

describe('useOverlayPublisher', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('merges quick changes into one save, then broadcasts', async () => {
    const onError = jest.fn();
    const { result } = await renderHook(() => useOverlayPublisher('m-1', { tournamentId: 't-1', admin }, onError));
    await act(async () => {
      result.current({ color: 'yellow' });
      result.current({ flashes: false });
    });
    await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockSave).toHaveBeenCalledTimes(1);
    expect(mockSave).toHaveBeenCalledWith('t-1', 'm-1', { color: 'yellow', flashes: false });
    await act(async () => { await Promise.resolve(); });
    expect(mockBroadcast).toHaveBeenCalledWith(TOKEN);
    expect(onError).not.toHaveBeenCalled();
  });

  it('does nothing until the overlay is linked', async () => {
    const { result } = await renderHook(() => useOverlayPublisher('m-1', null, jest.fn()));
    await act(async () => { result.current({ color: 'yellow' }); });
    await act(async () => { jest.advanceTimersByTime(300); });
    expect(mockSave).not.toHaveBeenCalled();
  });
});
