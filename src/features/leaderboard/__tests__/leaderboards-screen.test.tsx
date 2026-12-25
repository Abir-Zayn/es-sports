import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { startOfMonth, startOfWeek } from 'date-fns';

import { fake } from '@/features/tournament/__fixtures__/supabase-fake';
import { ThemeProvider } from '@/theme';

import { LeaderboardsScreen } from '../screens/leaderboards-screen';
import { periodStartIso } from '../utils/use-leaderboard';

jest.mock('@/features/profile/profile-photos', () => ({ fetchProfilePhotos: jest.fn().mockResolvedValue({}) }));
jest.mock('@/lib/supabase', () => ({ supabase: jest.requireActual('@/features/tournament/__fixtures__/supabase-fake').fake }));
const mockProfile = { profile: {} as { id: string; district?: string; area?: string; areaId?: number }, status: 'ready', reload: jest.fn() };
jest.mock('@/features/profile/profile-provider', () => ({ useProfile: () => mockProfile }));
jest.mock('@/features/places/utils/use-areas', () => ({
  useAreas: () => ({ data: [
    { id: 7, division: 'Chattogram', name: 'Halishahar' }, { id: 90, division: 'Rangpur', name: 'Dhap' }, { id: 91, division: 'Rangpur', name: 'Tajhat' },
  ], isPending: false, isError: false }),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), canGoBack: () => true, replace: jest.fn() }) }));

// `short_name` is a team's: the screen opens on Teams, which may draw these rows before a test changes tab.
const row = (name: string, runs: number, wickets: number, innings = 1, ballsBowled = 12) => ({
  short_name: 'ALP',
  profile_id: `id-${name}`, name, team_name: 'Alpha XI', team_short: 'ALP', matches: innings, innings, runs, balls_faced: 30, fours: 1,
  sixes: 0, outs: 1, highest: runs, highest_not_out: false, highest_balls: 30, highest_overs: 20, balls_bowled: ballsBowled,
  runs_conceded: 12, wickets, dots: 4, best_wickets: wickets, best_runs: 12, best_overs: 20, rank: 1,
});

const team = (name: string, wins: number, matches: number) => ({
  team_id: `team-${name}`, name, short_name: 'ALP', logo_url: null, division: 'Chattogram', area: 'Halishahar', matches, wins, losses: matches - wins,
  runs: matches * 120, wickets: matches * 7, rank: 1, mine: false,
});
const lastArgs = () => fake.rpc.mock.calls.at(-1);

async function show(tab?: 'Batting' | 'Bowling') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}><LeaderboardsScreen /></QueryClientProvider></ThemeProvider>);
  if (tab) await fireEvent.press(screen.getByText(tab));
}

const openPlaces = () => fireEvent.press(screen.getByRole('button', { name: /^Place, / }));

async function pickPlace(name: string | RegExp) {
  await openPlaces();
  await fireEvent.press(await screen.findByRole('radio', { name }));
}

async function pickPeriod(label: string) {
  await fireEvent.press(screen.getByRole('button', { name: /^Time period/ }));
  await fireEvent.press(await screen.findByRole('radio', { name: label }));
}

beforeEach(() => {
  fake.reset();
  mockPush.mockClear();
  mockProfile.profile = { id: 'me', district: 'Chattogram', area: 'Halishahar', areaId: 7 };
  mockProfile.status = 'ready';
});

it('starts with the teams with most wins in the country and opens a team', async () => {
  fake.rpcResult = { data: [team('Alpha XI', 4, 6), team('Bravo XI', 2, 3)], error: null };
  await show();
  await fireEvent.press(await screen.findByLabelText('1. Alpha XI, Halishahar, Chattogram, 4 wins, Played 6'));
  expect(lastArgs()).toEqual(['leaderboard_teams', { p_metric: 'wins', p_limit: 100 }]);
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/team/[id]', params: { id: 'team-Alpha XI' } });

  await fireEvent.press(screen.getByText('Win rate'));
  expect(await screen.findByLabelText('2. Bravo XI, Halishahar, Chattogram, 67% win rate, Won 2 of 3')).toBeTruthy();
  expect(screen.getByText('At least 3 matches played.')).toBeTruthy();

  await fireEvent.press(screen.getByText('Runs'));
  expect(await screen.findByLabelText('1. Alpha XI, Halishahar, Chattogram, 720 runs, Played 6')).toBeTruthy();
  expect(lastArgs()).toEqual(['leaderboard_teams', { p_metric: 'total-runs', p_limit: 100 }]);
  await fireEvent.press(screen.getByText('Wickets'));
  expect(await screen.findByLabelText('2. Bravo XI, Halishahar, Chattogram, 21 wkts, Played 3')).toBeTruthy();
});

it('shows batting with its three lists and opens a player', async () => {
  fake.rpcResult = { data: [row('Rafi Hasan', 50, 1), row('Nayeem Islam', 20, 3)], error: null };
  await show('Batting');
  await fireEvent.press(await screen.findByLabelText('1. Rafi Hasan, Alpha XI, 50 runs, SR 166.7'));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/player/[id]', params: { id: 'id-Rafi Hasan', name: 'Rafi Hasan' } });
  expect(screen.getByText('Average')).toBeTruthy();
  expect(screen.queryByText('Most sixes')).toBeNull();
  await fireEvent.press(screen.getByText('Highest score'));
  expect(await screen.findByLabelText('1. Rafi Hasan, Alpha XI, 50 runs, 20 ov match')).toBeTruthy();
  expect(lastArgs()?.[1]).toMatchObject({ p_metric: 'highest' });
});

it('ranks any division for someone who lives in another one', async () => {
  fake.rpcResult = { data: [row('Rafi Hasan', 50, 1)], error: null };
  await show('Bowling');
  await pickPlace('Rangpur');
  expect(await screen.findByRole('button', { name: 'Place, Rangpur' })).toBeTruthy();
  expect(await screen.findByLabelText(/^1\. Rafi Hasan/)).toBeTruthy();
  expect(lastArgs()).toEqual(['leaderboard_players', { p_metric: 'wickets', p_min_balls: 60, p_limit: 100, p_division: 'Rangpur' }]);
  // The viewer lives in Chattogram, so not being on this list is no news.
  expect(screen.queryByText('You’re not on this list yet.')).toBeNull();
  // The place stays when the list changes.
  await fireEvent.press(screen.getByText('Teams'));
  expect(lastArgs()).toEqual(['leaderboard_teams', { p_metric: 'wins', p_limit: 100, p_division: 'Rangpur' }]);
});

it('ranks one area of any division, together with the time period', async () => {
  fake.rpcResult = { data: [], error: null };
  await show('Bowling');
  await openPlaces();
  await fireEvent.press(await screen.findByRole('button', { name: 'Areas of Rangpur' }));
  expect(screen.getByRole('radio', { name: 'All of Rangpur' })).toBeTruthy();
  expect(screen.queryByRole('radio', { name: /Halishahar/ })).toBeNull();
  await fireEvent.press(screen.getByRole('radio', { name: 'Tajhat' }));
  await pickPeriod('This month');
  expect(screen.getByRole('button', { name: 'Place, Tajhat, Rangpur' })).toBeTruthy();
  expect(lastArgs()?.[1]).toEqual({
    p_metric: 'wickets', p_min_balls: 24, p_limit: 100, p_area_id: 91, p_since: startOfMonth(new Date()).toISOString(),
  });
});

it('finds a place by typing part of its name', async () => {
  fake.rpcResult = { data: [], error: null };
  await show();
  await openPlaces();
  await fireEvent.changeText(screen.getByPlaceholderText('Search division or area'), 'dha');
  expect(screen.getByRole('radio', { name: 'Dhaka' })).toBeTruthy();
  expect(screen.queryByRole('radio', { name: 'Rangpur' })).toBeNull();
  await fireEvent.press(screen.getByRole('radio', { name: 'Dhap, Rangpur' }));
  expect(lastArgs()?.[1]).toEqual({ p_metric: 'wins', p_limit: 100, p_area_id: 90 });
  await openPlaces();
  await fireEvent.changeText(screen.getByPlaceholderText('Search division or area'), 'zzz');
  expect(screen.getByText('No place matches “zzz”.')).toBeTruthy();
});

it('offers the viewer’s own area first, or a way to add it', async () => {
  fake.rpcResult = { data: [], error: null };
  await show();
  await pickPlace('Halishahar, Chattogram');
  expect(lastArgs()?.[1]).toEqual({ p_metric: 'wins', p_limit: 100, p_area_id: 7 });
  mockProfile.profile = { id: 'me' };
  await openPlaces();
  await fireEvent.press(screen.getByText('Add your area'));
  expect(mockPush).toHaveBeenCalledWith('/profile/edit');
});

it('always offers a way on from an empty list', async () => {
  fake.rpcResult = { data: [], error: null };
  await show();
  await pickPlace('Rangpur');
  await pickPeriod('This week');
  expect(await screen.findByText('Nothing from Rangpur yet')).toBeTruthy();
  await fireEvent.press(screen.getByText('Show all time'));
  await fireEvent.press(await screen.findByText('Show all Bangladesh'));
  await fireEvent.press(await screen.findByText('See tournaments'));
  expect(mockPush).toHaveBeenCalledWith('/tournaments');
});

it('shows the viewer’s own rank even below the last row', async () => {
  const players = Array.from({ length: 100 }, (_, i) => row(`Player ${i}`, 500 - i, 0));
  fake.rpcResult = { data: [...players, { ...row('Me', 10, 0), profile_id: 'me', rank: 140 }], error: null };
  await show('Batting');
  expect(await screen.findByLabelText(/^Your rank: 140\. Me, Alpha XI, 10 runs/)).toBeTruthy();
  // The list itself holds the 97 after the podium, without a stray 101st row.
  expect(screen.queryByLabelText(/^101\. /)).toBeNull();
  fake.rpcResult = { data: players, error: null };
  await pickPeriod('This week');
  expect(await screen.findByText('You’re not on this list yet.')).toBeTruthy();
});

it('shows the rank of the viewer’s own team', async () => {
  fake.rpcResult = { data: [team('Alpha XI', 4, 6), { ...team('My XI', 1, 6), rank: 12, mine: true }], error: null };
  await show();
  expect(await screen.findByLabelText(/^Your team’s rank: 12\. My XI/)).toBeTruthy();
});

it('computes periodStartIso deterministically for all, month and week', () => {
  const sample = new Date(2026, 10, 24, 15, 30, 0); // Tue Nov 24, 2026 local
  expect(periodStartIso('all', sample)).toBeUndefined();
  expect(periodStartIso('month', sample)).toBe(startOfMonth(sample).toISOString());
  expect(periodStartIso('week', sample)).toBe(startOfWeek(sample, { weekStartsOn: 0 }).toISOString());
});

it('scales the economy minimum overs down for shorter time windows', async () => {
  fake.rpcResult = { data: [], error: null };
  await show('Bowling');
  await fireEvent.press(screen.getByText('Economy'));
  expect(await screen.findByText('At least 10 overs bowled.')).toBeTruthy();
  expect(screen.getByText('Nobody qualifies yet')).toBeTruthy();
  fake.rpcResult = { data: [row('Rafi Hasan', 50, 1, 1, 12)], error: null };
  await pickPeriod('This week');
  expect(await screen.findByText('At least 2 overs bowled.')).toBeTruthy();
  expect(screen.getByText('Rafi Hasan')).toBeTruthy();
});

it('puts three on the podium and lists the rest below', async () => {
  fake.rpcResult = { data: Array.from({ length: 5 }, (_, i) => row(`Player ${i}`, 60 - i * 3, 0)), error: null };
  await show('Batting');
  expect(await screen.findByLabelText('1. Player 0, Alpha XI, 60 runs, SR 200.0')).toBeTruthy();
  expect(screen.getByLabelText('4. Player 3, Alpha XI, 51 runs, SR 170.0')).toBeTruthy();
  expect(screen.getByLabelText('5. Player 4, Alpha XI, 48 runs, SR 160.0')).toBeTruthy();
});

it('shows period-specific empty messages when no tournament match finished', async () => {
  fake.rpcResult = { data: [], error: null };
  await show();
  expect(await screen.findByText('No completed tournament matches yet')).toBeTruthy();
  await pickPeriod('This month');
  expect(await screen.findByText('No completed tournament matches this month')).toBeTruthy();
  await pickPeriod('This week');
  expect(await screen.findByText('No completed tournament matches this week')).toBeTruthy();
});

it('offers a retry when the board cannot be loaded', async () => {
  fake.rpcResult = { data: null, error: { code: '08006', message: 'offline' } };
  await show();
  expect(await screen.findByText(/Could not reach the server/)).toBeTruthy();
  expect(screen.getByText('Try again')).toBeTruthy();
});
