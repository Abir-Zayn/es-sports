import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { seedEvents, seedMatch, seedPlayers } from '@/features/match/__fixtures__/seed-match';
import { ThemeProvider } from '@/theme';

import { PublicScorecardScreen } from '../screens/public-scorecard-screen';
import { fetchPublicScorecard } from '../server/public-matches';

jest.mock('expo-router', () => ({
  router: { push: jest.fn() }, useRouter: () => ({ push: jest.fn() }), useLocalSearchParams: () => ({ id: 'm1' }),
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('../server/public-matches', () => ({ fetchPublicScorecard: jest.fn() }));

const fetchMock = fetchPublicScorecard as jest.Mock;
let client: QueryClient;
async function show() {
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}><PublicScorecardScreen /></QueryClientProvider></ThemeProvider>);
}
afterEach(() => client.clear());

test('a visitor sees both teams in full, one innings at a time', async () => {
  fetchMock.mockResolvedValue({ tournament_name: 'City Cup', match: seedMatch, players: seedPlayers, events: seedEvents });
  await show();
  expect(await screen.findByText('City Cup')).toBeTruthy();
  // The second innings is open first; its card names who got each batter out.
  expect(screen.getByText('c Nayeem b Rashedul')).toBeTruthy();
  await fireEvent.press(screen.getByText('6.0 ov · 1st innings'));
  expect(screen.getByText('c Jahidul b Rakib')).toBeTruthy();
  expect(screen.getByText(/Rashedul Islam, Nayeem Uddin/)).toBeTruthy();
});

test('a match that is not over, or not there, says so', async () => {
  fetchMock.mockResolvedValue(null);
  await show();
  expect(await screen.findByText(/find|found/i)).toBeTruthy();
});
