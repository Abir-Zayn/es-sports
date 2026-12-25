import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { fake } from '@/features/tournament/__fixtures__/supabase-fake';
import { ThemeProvider } from '@/theme';

import { HallOfFameScreen } from '../hall-of-fame-screen';

jest.mock('@/lib/supabase', () => ({ supabase: jest.requireActual('@/features/tournament/__fixtures__/supabase-fake').fake }));
jest.mock('@/features/profile/profile-photos', () => ({ fetchProfilePhotos: jest.fn().mockResolvedValue({}) }));
const mockProfile = { profile: { id: 'me' }, status: 'ready', reload: jest.fn() };
jest.mock('@/features/profile/profile-provider', () => ({ useProfile: () => mockProfile }));
jest.mock('@/features/places/utils/use-areas', () => ({ useAreas: () => ({ data: [], isPending: false, isError: false }) }));
const mockSnackbar = jest.fn();
jest.mock('@/components/ui/snackbar', () => ({ ...jest.requireActual('@/components/ui/snackbar'), showSnackbar: (message: string) => mockSnackbar(message) }));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true, replace: jest.fn() }) }));
// The worklets runtime does not exist under Jest, so animated values apply at once.
jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual('react-native');
  const now = (value: unknown) => value;
  return {
    __esModule: true, default: { View }, Easing: { out: now, cubic: now },
    useAnimatedStyle: (style: () => object) => style(), useReducedMotion: () => false, useSharedValue: (value: number) => ({ value }), withTiming: now,
  };
});

const player = (name: string, points: number, votes: number, voted = false) =>
  ({ id: `id-${name}`, name, team_name: 'Alpha XI', points, average: null, runs: points, wickets: 0, matches: 2, votes, voted });
const hall = (over: object = {}) => ({
  starts_on: '2026-12-01', ends_on: '2026-12-31', vote_until: '2027-01-07', status: 'final', has_older: true,
  players: [player('Jarif', 90, 1), player('Karim', 70, 3)],
  teams: [{ id: 'team-1', name: 'Alpha XI', logo_url: null, matches: 3, wins: 2, runs: 400, wickets: 20 }], ...over,
});
/** The server: reads return `current`, votes change it unless `refuse` is set. */
let current: ReturnType<typeof hall>;
let refuse = false;
const reads = () => fake.rpc.mock.calls.filter(([name]) => name === 'hall_of_fame').map(([, args]) => args);

async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}><HallOfFameScreen /></QueryClientProvider></ThemeProvider>);
}

beforeEach(() => {
  fake.reset();
  jest.clearAllMocks();
  current = hall();
  refuse = false;
  fake.rpc.mockImplementation(async (name, args) => {
    if (name !== 'vote_hall_player') return { data: current, error: null };
    if (refuse) return { data: null, error: { code: '22023', message: 'Voting is closed' } };
    const { p_profile, p_vote } = args as { p_profile: string; p_vote: boolean };
    current = { ...current, players: current.players.map((p) => (p.id === p_profile ? { ...p, voted: p_vote, votes: p.votes + (p_vote ? 1 : -1) } : p)) };
    return { data: null, error: null };
  });
});

it('shows the system pick and the fan pick of the last finished month, with vote shares and no voting', async () => {
  await show();
  const system = await screen.findByLabelText('System pick card, Player of the month');
  expect(reads()).toEqual([{ p_kind: 'month', p_back: 1 }]);
  expect(screen.getByText('December 2026')).toBeTruthy();
  expect(screen.getByText('25% of votes')).toBeTruthy();
  expect(screen.getByText('75% of votes')).toBeTruthy();
  expect(screen.queryByText('Vote')).toBeNull();
  await fireEvent.press(system);
  expect(screen.getByLabelText('System pick: Jarif, Pts 90.0, Runs 90, Wkts 0, Avg —')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Fan pick card, Player of the month'));
  await fireEvent.press(screen.getByLabelText('Fan pick: Karim, Votes 75%, Runs 70, Wkts 0, Avg —'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/player/[id]', params: { id: 'id-Karim', name: 'Karim' } });
});

it('lets a person vote for several players and take a vote back', async () => {
  current = hall({ status: 'voting' });
  await show();
  expect(await screen.findByText(/Voting is open until 7 January/)).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Vote for Jarif'));
  await fireEvent.press(screen.getByLabelText('Vote for Karim'));
  await waitFor(() => expect(current.players.map((p) => p.votes)).toEqual([2, 4]));
  expect(await screen.findByText('33% of votes')).toBeTruthy();
  await fireEvent.press(await screen.findByLabelText('Take back your vote for Jarif'));
  await waitFor(() => expect(current.players.map((p) => p.votes)).toEqual([1, 4]));
  expect(fake.rpc).toHaveBeenCalledWith('vote_hall_player', { p_kind: 'month', p_starts_on: '2026-12-01', p_profile: 'id-Jarif', p_vote: false });
  expect(await screen.findByLabelText('Vote for Jarif')).toBeTruthy();
});

it('does not let a nominee vote for themselves', async () => {
  current = hall({ status: 'voting', players: [{ ...player('Jarif', 90, 1), id: 'me' }, player('Karim', 70, 3)] });
  await show();
  expect(await screen.findByLabelText('Vote for Karim')).toBeTruthy();
  expect(screen.queryByLabelText('Vote for Jarif')).toBeNull();
  expect(screen.getByText('You')).toBeTruthy();
});

it('puts the vote back and says so when it was not saved', async () => {
  current = hall({ status: 'voting' });
  refuse = true;
  await show();
  await fireEvent.press(await screen.findByLabelText('Vote for Karim'));
  await waitFor(() => expect(mockSnackbar).toHaveBeenCalledWith('Your vote was not saved. Check your connection and try again.'));
  expect(await screen.findByLabelText('Vote for Karim')).toBeTruthy();
});

it('shows the team of the season for a division, without voting', async () => {
  await show();
  await screen.findByText('December 2026');
  await fireEvent.press(screen.getByText('Teams'));
  current = hall({ starts_on: '2026-09-01' });
  await fireEvent.press(screen.getByText('Season'));
  expect(await screen.findByText('Sep – Dec 2026')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^Place/));
  await fireEvent.press(screen.getByText('Rangpur'));
  await waitFor(() => expect(reads().at(-1)).toEqual({ p_kind: 'season', p_back: 1, p_division: 'Rangpur' }));
  await fireEvent.press(await screen.findByLabelText('Winner card, Team of the season'));
  await fireEvent.press(screen.getByText('View team'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/team/[id]', params: { id: 'team-1' } });
  expect(screen.queryByText('Nominees')).toBeNull();
});

it('steps to an earlier period, and from an empty one to the running one', async () => {
  await show();
  await fireEvent.press(await screen.findByLabelText('Earlier period'));
  await waitFor(() => expect(reads().at(-1)).toEqual({ p_kind: 'month', p_back: 2 }));
  current = hall({ starts_on: '2025-01-01', players: [], teams: [], has_older: false });
  await fireEvent.press(screen.getByText('Year'));
  expect(await screen.findByText('No winners for this period')).toBeTruthy();
  expect(screen.queryByLabelText('Earlier period')).toBeNull();
  current = hall({ status: 'running', players: [player('Jarif', 90, 0)] });
  await fireEvent.press(screen.getByText('See the current period'));
  expect(await screen.findByLabelText('Leading so far card, Player of the year')).toBeTruthy();
  expect(screen.queryByText(/% of votes/)).toBeNull();
  expect(screen.queryByLabelText('Later period')).toBeNull();
});
