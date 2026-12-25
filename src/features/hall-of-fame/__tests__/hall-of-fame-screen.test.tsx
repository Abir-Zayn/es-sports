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
jest.mock('react-native-reanimated', () => require('@/features/match/__fixtures__/reanimated-stub'));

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

it('puts the system pick and the fan pick of the last finished month on the board, then how fans voted', async () => {
  await show();
  await fireEvent.press(await screen.findByLabelText('Fan pick, Karim, Alpha XI, 75% of votes'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/player/[id]', params: { id: 'id-Karim', name: 'Karim' } });
  expect(screen.getByLabelText('System pick, Jarif, Alpha XI, 90 pts')).toBeTruthy();
  expect(reads()).toEqual([{ p_kind: 'month', p_back: 1 }]);
  expect(screen.getByText('Player of the month')).toBeTruthy();
  expect(screen.getByText('December 2026')).toBeTruthy();
  expect(screen.getByText('Voting closed')).toBeTruthy();
  // The most votes first.
  expect(screen.getAllByLabelText(/pts, \d+% of votes$/).map((row) => row.props.accessibilityLabel.split(',')[0])).toEqual(['Karim', 'Jarif']);
  expect(screen.queryByText('Vote')).toBeNull();
});

it('shows one portrait when the figures and the fans agree', async () => {
  current = hall({ players: [player('Jarif', 90, 3), player('Karim', 70, 1)] });
  await show();
  expect(await screen.findByLabelText('System pick and fan pick, Jarif, Alpha XI, 90 pts, 75% of votes')).toBeTruthy();
  expect(screen.queryByLabelText(/^Fan pick/)).toBeNull();
});

it('lets a person vote for several players and take a vote back', async () => {
  current = hall({ status: 'voting' });
  await show();
  expect(await screen.findByText('Vote until 7 January')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Vote for Jarif'));
  await fireEvent.press(screen.getByLabelText('Vote for Karim'));
  await waitFor(() => expect(current.players.map((p) => p.votes)).toEqual([2, 4]));
  expect(await screen.findByText('33%', { includeHiddenElements: true })).toBeTruthy();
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

it('shows the team award under the player award, for a division', async () => {
  await show();
  current = hall({ starts_on: '2026-09-01' });
  await fireEvent.press(await screen.findByText('Season'));
  expect(await screen.findByText('Sep – Dec 2026')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^Place/));
  await fireEvent.press(screen.getByText('Rangpur'));
  await waitFor(() => expect(reads().at(-1)).toEqual({ p_kind: 'season', p_back: 1, p_division: 'Rangpur' }));
  expect(await screen.findByText('Team of the season')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Alpha XI, Won 2 of 3 · 400 runs'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/team/[id]', params: { id: 'team-1' } });
});

it('opens on the running period when the last one had no winners, and says how to get on the board', async () => {
  const none = { players: [], teams: [], has_older: false };
  fake.rpc.mockImplementation(async (_name, args) => ({
    data: (args as { p_back: number }).p_back === 1 ? hall({ ...none, starts_on: '2026-11-01' }) : hall({ ...none, status: 'running' }), error: null,
  }));
  await show();
  expect(await screen.findByLabelText('December 2026. This one is wide open. Win tournament matches to get your name on the board.')).toBeTruthy();
  expect(screen.getByText('December 2026')).toBeTruthy();
  expect(screen.getByText('How winners are picked')).toBeTruthy();
  await fireEvent.press(screen.getByText('See tournaments'));
  expect(mockPush).toHaveBeenCalledWith('/tournaments');
});

it('shows who leads the running period and when the vote opens, without shares', async () => {
  await show();
  await screen.findByText('December 2026');
  current = hall({ status: 'running', players: [player('Jarif', 90, 0)] });
  await fireEvent.press(screen.getByLabelText('Later period'));
  expect(await screen.findByLabelText('Leading so far, Jarif, Alpha XI, 90 pts')).toBeTruthy();
  expect(screen.getByText('Fan vote opens 1 January')).toBeTruthy();
  expect(screen.queryByText(/%/, { includeHiddenElements: true })).toBeNull();
  expect(screen.queryByLabelText('Later period')).toBeNull();
});

it('steps to an earlier period, and back to the running one when it is empty', async () => {
  await show();
  current = hall({ starts_on: '2026-11-01', ends_on: '2026-11-30', players: [], teams: [], has_older: false });
  await fireEvent.press(await screen.findByLabelText('Earlier period'));
  await waitFor(() => expect(reads().at(-1)).toEqual({ p_kind: 'month', p_back: 2 }));
  expect(await screen.findByLabelText('November 2026. No winners this time. No tournament matches counted in this period.')).toBeTruthy();
  expect(screen.queryByLabelText('Earlier period')).toBeNull();
  await fireEvent.press(screen.getByText('See the current period'));
  await waitFor(() => expect(reads().at(-1)).toEqual({ p_kind: 'month', p_back: 0 }));
});

it('explains a failed load and tries again', async () => {
  const real = fake.rpc.getMockImplementation()!;
  fake.rpc.mockImplementation(async () => ({ data: null, error: { message: 'offline' } }));
  await show();
  expect(await screen.findByText('Could not reach the server. Check your connection and try again.')).toBeTruthy();
  fake.rpc.mockImplementation(real);
  await fireEvent.press(screen.getByText('Try again'));
  expect(await screen.findByText('Voting closed')).toBeTruthy();
});
