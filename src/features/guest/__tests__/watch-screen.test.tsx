import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { ThemeProvider } from '@/theme';

import { fetchPublicMatches, type PublicMatchRow } from '../server/public-matches';
import { WatchScreen } from '../screens/watch-screen';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() }, useRouter: () => ({ push: jest.fn() }), usePathname: () => '/watch',
}));
jest.mock('../server/public-matches', () => ({ fetchPublicMatches: jest.fn() }));

const fetchMock = fetchPublicMatches as jest.Mock;
const push = router.push as jest.Mock;

const row = (over: Partial<PublicMatchRow>): PublicMatchRow => ({
  id: 'm1', tournament_name: null, status: 'live', scheduled_at: null, started_at: '2026-12-25T09:00:00Z', completed_at: null,
  created_at: '2026-12-25T08:00:00Z', overs_limit: 5, match_days: null, toss_winner_side: 'a', toss_decision: 'bat',
  team_a_name: 'Alpha', team_a_short: 'ALP', team_a_tone: 'blue', team_a_image_url: null, team_a_runs: 24, team_a_wickets: 2, team_a_balls: 15,
  team_b_name: 'Bravo', team_b_short: 'BRV', team_b_tone: 'yellow', team_b_image_url: null, team_b_runs: null, team_b_wickets: null, team_b_balls: null,
  winner_side: null, result_summary: null, ...over,
});
const ROWS: Record<string, PublicMatchRow[]> = {
  live: [row({})],
  upcoming: [row({ id: 'm2', status: 'scheduled', tournament_name: 'City Cup', scheduled_at: '2026-12-28T03:00:00Z', team_a_name: 'Comets', team_a_runs: null })],
  previous: [row({ id: 'm3', status: 'completed', completed_at: '2026-12-20T10:00:00Z', team_a_name: 'Delta', team_b_runs: 20, winner_side: 'a', result_summary: 'Delta won by 4 runs' })],
};

let client: QueryClient;
async function show() {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}><WatchScreen /></QueryClientProvider></ThemeProvider>);
}
beforeEach(() => {
  jest.clearAllMocks();
  fetchMock.mockImplementation((list: string) => Promise.resolve(ROWS[list]));
});
afterEach(() => client.clear());

test('a visitor sees live scores, upcoming matches and results', async () => {
  await show();
  expect(await screen.findByText('24/2')).toBeTruthy();
  await fireEvent.press(screen.getByText('Upcoming'));
  expect(await screen.findByText('Comets')).toBeTruthy();
  await fireEvent.press(screen.getByText('Previous'));
  expect(await screen.findByText('Delta won by 4 runs')).toBeTruthy();
});

test('a finished match opens its scorecard without asking to log in', async () => {
  await show();
  await fireEvent.press(await screen.findByText('Previous'));
  await fireEvent.press(await screen.findByText('Delta won by 4 runs'));
  expect(push).toHaveBeenCalledWith({ pathname: '/watch/[id]', params: { id: 'm3' } });
  expect(screen.queryByText('Log in to see more')).toBeNull();
});

test('opening a live match asks to log in or create an account', async () => {
  await show();
  await fireEvent.press(await screen.findByText('24/2'));
  expect(await screen.findByText('Log in to see more')).toBeTruthy();
  expect(push).not.toHaveBeenCalled();
  await fireEvent.press(screen.getAllByText('Create account').at(-1)!);
  expect(push).toHaveBeenCalledWith('/sign-up');
});

test('with nothing live, it offers the previous matches', async () => {
  fetchMock.mockImplementation((list: string) => Promise.resolve(list === 'live' ? [] : ROWS[list]));
  await show();
  await fireEvent.press(await screen.findByText('See previous matches'));
  expect(await screen.findByText('Delta won by 4 runs')).toBeTruthy();
});

test('a failed load can be tried again', async () => {
  fetchMock.mockRejectedValueOnce(new Error('offline'));
  await show();
  await fireEvent.press(await screen.findByText('Try again'));
  expect(await screen.findByText('24/2')).toBeTruthy();
});
