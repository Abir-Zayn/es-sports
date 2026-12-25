import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { fake } from '@/features/tournament/__fixtures__/supabase-fake';
import { sizes, ThemeProvider } from '@/theme';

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
  starts_on: '2026-12-01', ends_on: '2026-12-31', vote_until: '2027-01-07', status: 'final',
  players: [player('Jarif', 90, 1), player('Karim', 70, 3)],
  teams: [{ id: 'team-1', name: 'Alpha XI', logo_url: null, matches: 3, wins: 2, runs: 400, wickets: 20 }], ...over,
});
/** The server: reads return `current`, votes change it unless `refuse` is set. */
let current: ReturnType<typeof hall>;
let refuse = false;
/** What was read for one award. */
const reads = (kind = 'month') => fake.rpc.mock.calls.filter(([name, args]) => name === 'hall_of_fame' && (args as { p_kind: string }).p_kind === kind).map(([, args]) => args);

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

/** Swipes the board to a slide, counted from 0. */
const swipeTo = (slide: number) => fireEvent(screen.getByTestId('hall-carousel'), 'momentumScrollEnd',
  { nativeEvent: { contentOffset: { x: slide * (Dimensions.get('window').width - 2 * sizes.gutter - 2) } } });
const position = () => screen.getByLabelText('Awards').props.accessibilityValue.text;

it('shows the system pick and the most voted player on slides of their own, then how fans voted', async () => {
  await show();
  expect(await screen.findByLabelText('System pick, Jarif, Alpha XI, 90 pts')).toBeTruthy();
  expect(screen.queryByLabelText(/^Most voted/)).toBeNull();
  await waitFor(() => expect(position()).toBe('Player of the Month, System pick, 1 of 6'));
  await swipeTo(1);
  expect(position()).toBe('Player of the Month, Most voted, 2 of 6');
  expect(screen.queryByLabelText(/^System pick/)).toBeNull();
  await fireEvent.press(screen.getByLabelText('Most voted, Karim, Alpha XI, 75% of votes'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/player/[id]', params: { id: 'id-Karim', name: 'Karim' } });
  expect(screen.getByText('December, 2026')).toBeTruthy();
  expect(screen.getByText('Voting closed')).toBeTruthy();
  // The most votes first.
  expect(screen.getAllByLabelText(/pts, \d+% of votes$/).map((row) => row.props.accessibilityLabel.split(',')[0])).toEqual(['Karim', 'Jarif']);
  expect(screen.queryByLabelText(/^Vote for/)).toBeNull();
});

it('swipes on from the month to the season and the year, with the tabs and the page following', async () => {
  await show();
  await waitFor(() => expect(position()).toBe('Player of the Month, System pick, 1 of 6'));
  await swipeTo(2);
  expect(screen.getByText('Player of the Season')).toBeTruthy();
  expect(screen.getByText('Team of the Season')).toBeTruthy();
  await fireEvent(screen.getByLabelText('Awards'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
  expect(position()).toBe('Player of the Month, Most voted, 2 of 6');
  await fireEvent.press(screen.getByText('Year'));
  expect(position()).toBe('Player of the Year, System pick, 5 of 6');
  expect(screen.getByText('Team of the Year')).toBeTruthy();
});

it('votes in the award on show', async () => {
  current = hall({ status: 'voting' });
  await show();
  await waitFor(() => expect(position()).toBe('Player of the Month, System pick, 1 of 6'));
  await swipeTo(2);
  await fireEvent.press(screen.getByLabelText('Vote for Jarif'));
  await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('vote_hall_player', { p_kind: 'season', p_starts_on: '2026-12-01', p_profile: 'id-Jarif', p_vote: true }));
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
  current = hall({ starts_on: '2026-09-01' });
  await show();
  await fireEvent.press(await screen.findByText('Season'));
  expect(await screen.findByText('Sep – Dec, 2026')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText(/^Place/));
  await fireEvent.press(screen.getByText('Rangpur'));
  await waitFor(() => expect(reads('season').at(-1)).toEqual({ p_kind: 'season', p_back: 1, p_division: 'Rangpur' }));
  expect(await screen.findByText('Team of the Season')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Alpha XI, Won 2 of 3 · 400 runs'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/team/[id]', params: { id: 'team-1' } });
});

it('opens on the running period when the last one had no winners, and says how to get on the board', async () => {
  const none = { players: [], teams: [] };
  fake.rpc.mockImplementation(async (_name, args) => ({
    data: (args as { p_back: number }).p_back === 1 ? hall({ ...none, starts_on: '2026-11-01' }) : hall({ ...none, status: 'running' }), error: null,
  }));
  await show();
  expect(await screen.findByLabelText('December, 2026. This one is wide open. Win tournament matches to get your name on the board.')).toBeTruthy();
  expect(screen.getByText('December, 2026')).toBeTruthy();
  expect(screen.getByText('How winners are picked')).toBeTruthy();
  await fireEvent.press(screen.getByText('See tournaments'));
  expect(mockPush).toHaveBeenCalledWith('/tournaments');
});

it('shows who leads the running period and when the vote opens, without shares', async () => {
  const running = hall({ status: 'running', players: [player('Jarif', 90, 0)] });
  fake.rpc.mockImplementation(async (_name, args) => ({
    data: (args as { p_back: number }).p_back === 1 ? hall({ players: [], teams: [], starts_on: '2026-11-01' }) : running, error: null,
  }));
  await show();
  expect(await screen.findByLabelText('Leading so far, Jarif, Alpha XI, 90 pts')).toBeTruthy();
  expect(screen.getByText('Fan vote opens 1 January')).toBeTruthy();
  expect(screen.queryByLabelText(/% of votes/)).toBeNull();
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

it('lists all ten nominees, and explains the rules in a sheet', async () => {
  current = hall({ status: 'voting', players: Array.from({ length: 10 }, (_, i) => player(`Player ${i}`, 90 - i, 1)) });
  await show();
  expect(await screen.findByLabelText('Vote for Player 9')).toBeTruthy();
  expect(screen.getAllByLabelText(/^Vote for/)).toHaveLength(10);
  expect(screen.queryByText('The top 10 go to a vote')).toBeNull();
  await fireEvent.press(screen.getByText('How winners are picked'));
  expect(screen.getByText('The top 10 go to a vote')).toBeTruthy();
  expect(screen.getByText('20 pts')).toBeTruthy();
});

it('filters the board and the list by who picked the winner, from the top bar', async () => {
  const names = () => screen.getAllByLabelText(/runs · 0 wkts/).map((row) => row.props.accessibilityLabel.split(',')[0]);
  const choose = async (from: string, to: string) => { await fireEvent.press(screen.getByLabelText(`Show winners by, ${from}`)); await fireEvent.press(screen.getByLabelText(to)); };
  current = hall({ status: 'voting' });
  await show();
  expect(await screen.findByLabelText(/^Jarif, System pick, Alpha XI/)).toBeTruthy();
  expect(screen.getByLabelText(/^Karim, Most voted, Alpha XI/)).toBeTruthy();
  await choose('All winners', 'Most voted, The most fan votes');
  await waitFor(() => expect(position()).toBe('Player of the Month, Most voted, 1 of 3'));
  expect(names()).toEqual(['Karim', 'Jarif']);
  await choose('Most voted', 'System pick, The most points');
  await waitFor(() => expect(position()).toBe('Player of the Month, System pick, 1 of 3'));
  expect(names()).toEqual(['Jarif', 'Karim']);
  expect(screen.queryByText('75%', { includeHiddenElements: true })).toBeNull();
});
