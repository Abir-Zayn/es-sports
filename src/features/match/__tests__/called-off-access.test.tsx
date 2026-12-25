import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { sampleLiveView } from '../__fixtures__/sample-live-view';
import { MatchLiveScreen } from '../screens/match-live-screen';
import type { LiveMatchViewData } from '../utils/live-view';

jest.mock('@/features/profile/profile-photos', () => ({ fetchProfilePhotos: jest.fn().mockResolvedValue({}) }));
jest.mock('react-native-reanimated', () => require('../__fixtures__/reanimated-stub'));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: '4be7e326-b00a-4166-96cf-2f9b92ce48d4' }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/features/scoring/handover/components/resume-scoring-action', () => {
  const { Text } = jest.requireActual('react-native');
  return { ResumeScoringAction: () => <Text>Continue scoring</Text> };
});
let mockView: LiveMatchViewData;
jest.mock('../server/use-live-match-data', () => ({ useLiveMatchData: () => ({ data: mockView, isRefetching: false, refetch: jest.fn() }) }));

it.each([
  ['awarded', 'completed', true], ['abandoned', 'completed', true], ['runs', 'completed', false], [null, 'forfeited', false], [null, 'live', true],
] as const)('a match that is %s (%s) can be opened by its scorer: %s', async (type, status, open) => {
  const sample = sampleLiveView();
  mockView = { ...sample, source: 'stored', header: { ...sample.header, status }, outcome: type ? { type, winner: null, margin: null } : null };
  await render(<QueryClientProvider client={new QueryClient()}><ThemeProvider><MatchLiveScreen /></ThemeProvider></QueryClientProvider>);
  expect(screen.queryByText('Continue scoring') !== null).toBe(open);
});
