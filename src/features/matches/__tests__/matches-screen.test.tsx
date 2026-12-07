import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { fetchIncomingOffers } from '@/features/scoring/handover/handover-repository';
import { hawks, strikers } from '@/features/tournament/__fixtures__/sample-teams';
import { ThemeProvider } from '@/theme';
import type { Fixture } from '@/types/cricket';

import { sampleCompletedMatches as mockCompleted } from '../__fixtures__/completed';
import { sampleUpcomingMatches as mockUpcoming } from '../__fixtures__/upcoming';
import { mapMatchRowsToFixtures } from '../matches-repository';
import { MatchesScreen } from '../matches-screen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useFocusEffect: (effect: () => void) => { jest.requireActual('react').useEffect(effect, [effect]); },
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
// The rows are stand-ins: the mapped fixtures are what the screen shows.
jest.mock('../matches-repository', () => ({
  ...jest.requireActual('../matches-repository'),
  fetchMatchRows: jest.fn(async () => []),
  mapMatchRowsToFixtures: jest.fn((_rows: unknown, status: string) => (status === 'completed' ? mockCompleted : mockUpcoming)),
}));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: { user: { id: 'u-sam' } } }) }));
jest.mock('@/features/scoring/handover/handover-repository', () => ({ fetchIncomingOffers: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const forfeitedMatch: Fixture = {
  id: 'm09',
  state: 'forfeited',
  title: 'Chattogram Premier League, Match 9',
  date: '2026-10-26',
  day: 'Mon, 26 Oct',
  time: '3:00 PM',
  sides: [
    { team: strikers, score: '', emphasised: false },
    { team: hawks, score: '', emphasised: false },
  ],
  note: 'Forfeited (No winner)',
};

const show = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return await render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <MatchesScreen />
      </ThemeProvider>
    </QueryClientProvider>,
  );
};

describe('matches tab', () => {
  beforeEach(() => {
    mockPush.mockClear();
    jest.mocked(mapMatchRowsToFixtures).mockImplementation((_rows, status) => (status === 'completed' ? mockCompleted : mockUpcoming));
    jest.mocked(fetchIncomingOffers).mockReset().mockResolvedValue([]);
  });

  it('lists every upcoming match under month headings, the year only once it changes', async () => {
    await show();
    expect(await screen.findByText('Patenga Riders')).toBeTruthy();
    for (const heading of ['October', 'November', 'December', 'January 2027']) {
      expect(screen.getByText(heading)).toBeTruthy();
    }
    expect(screen.getAllByText('vs')).toHaveLength(6);
    // Upcoming matches carry no score and no LIVE badge.
    expect(screen.queryAllByText(/^\d+\/\d+/)).toHaveLength(0);
    expect(screen.queryByText('LIVE')).toBeNull();
  });

  it('opens an upcoming match on its info screen', async () => {
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: /^Friendly, Sun, 1 Nov, 3:00 PM/ }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/match/[id]/info', params: { id: 'f21' } });
  });

  it('shows two filter badges: Upcoming and Completed, with no redundant status badge on tiles', async () => {
    await show();
    expect(screen.getByRole('tab', { name: 'Upcoming' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Completed' })).toBeTruthy();
    expect(await screen.findByText('Patenga Riders')).toBeTruthy();
    // Only the filter tab shows "Upcoming"
    expect(screen.getAllByText('Upcoming')).toHaveLength(1);
  });

  it('switches to completed matches on pressing Completed badge, showing results and no redundant badge on tiles', async () => {
    await show();
    await fireEvent.press(screen.getByRole('tab', { name: 'Completed' }));
    expect(await screen.findByText('Chattogram Strikers')).toBeTruthy();
    expect(screen.getByText('Strikers won by 18 runs')).toBeTruthy();
    // Only the filter tab shows "Completed"
    expect(screen.getAllByText('Completed')).toHaveLength(1);
    // Tapping a completed match opens its scorecard
    await fireEvent.press(screen.getByRole('button', { name: /Chattogram Strikers 176\/6\(20\), Halishahar Hawks 158\/9\(20\)/ }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/match/[id]/scorecard', params: { id: 'm11' } });
  });

  it('switches back to upcoming matches when pressing Upcoming tab', async () => {
    await show();
    await fireEvent.press(screen.getByRole('tab', { name: 'Completed' }));
    expect(await screen.findByText('Chattogram Strikers')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Upcoming' }));
    expect(await screen.findByText('Patenga Riders')).toBeTruthy();
  });

  it('keeps a forfeited match on the completed tab, badged and with no winner', async () => {
    jest.mocked(mapMatchRowsToFixtures).mockImplementation((_rows, status) => (status === 'completed' ? [forfeitedMatch] : mockUpcoming));
    await show();
    await fireEvent.press(screen.getByRole('tab', { name: 'Completed' }));

    expect(await screen.findByText('Forfeited (No winner)')).toBeTruthy();
    expect(screen.getByText('Forfeited')).toBeTruthy();
    expect(screen.queryByText('LIVE')).toBeNull();
    // A forfeited match is over, so it opens like any other finished one.
    await fireEvent.press(screen.getByRole('button', { name: /Forfeited \(No winner\)$/ }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/match/[id]/scorecard', params: { id: 'm09' } });
  });

  it('shows no banner when no scoring request is waiting', async () => {
    await show();
    await screen.findByText('Patenga Riders');
    expect(screen.queryByText(/asks you to score/)).toBeNull();
  });

  it('shows a waiting scoring request as a banner that opens the request screen', async () => {
    jest.mocked(fetchIncomingOffers).mockResolvedValue([{
      id: 'h1', matchId: 'm1', fromUser: 'u-rafi', toUser: 'u-sam', initiatedBy: 'u-rafi', status: 'pending',
      expiresAt: new Date(Date.now() + 10 * 60_000).toISOString(), fromName: 'Rafi', teamA: 'Strikers', teamB: 'Tigers',
    }]);
    await show();
    expect(await screen.findByText('Rafi asks you to score')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'View request' }));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/handover/[id]', params: { id: 'h1' } });
  });
});
