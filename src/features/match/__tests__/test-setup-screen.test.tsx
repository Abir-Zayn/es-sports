import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';

import { createFriendlyMatch } from '@/features/scoring/data/friendly-create';
import { ThemeProvider } from '@/theme';

import { fillFriendlyForm, quickAdd, sideAction } from '../__fixtures__/friendly-steps';
import { FriendlySetupScreen } from '../screens/friendly-setup-screen';

const mockReplace = jest.fn();
jest.mock('@/features/scoring/data/friendly-create', () => ({
  createFriendlyMatch: jest.fn().mockResolvedValue('match-id'),
  FriendlySetupExpiredError: class FriendlySetupExpiredError extends Error {},
}));
jest.mock('../server/team-image-sweep', () => ({ sweepOrphanTeamImagesDaily: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@/features/profile/server/search-players', () => ({ searchPlayers: jest.fn().mockResolvedValue([]), suggestPlayers: jest.fn().mockResolvedValue([]) }));
jest.mock('../components/saved-friendlies', () => ({ SavedFriendlies: () => null }));
jest.mock('@/features/tournament/data/venues-repository', () => ({
  venuesKey: ['venues'], addVenue: jest.fn().mockResolvedValue(undefined),
  fetchVenues: jest.fn().mockResolvedValue([{ city: 'Chittagong', venue: 'MA Aziz Stadium' }]),
}));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn().mockResolvedValue(null), setItemAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace, canGoBack: () => true }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: { user: { id: 'me' } } }) }));
jest.mock('@/features/profile/profile-provider', () => ({ useProfile: () => ({ profile: { fullName: 'Organiser Me' } }) }));

async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <ThemeProvider><QueryClientProvider client={client}><FriendlySetupScreen kind="test" /></QueryClientProvider></ThemeProvider>,
  );
}

describe('Test match setup', () => {
  beforeEach(() => {
    jest.mocked(createFriendlyMatch).mockClear();
    mockReplace.mockReset();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it('asks for the days and the overs a day instead of a bowler limit, and adds up the overs', async () => {
    await show();
    expect(screen.getByText('Test Match Setup')).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Limit overs per bowler' })).toBeNull();
    expect(screen.getByText(/^80 overs in all/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: '4 days' }));
    await fireEvent.press(screen.getByRole('radio', { name: '90 overs' }));
    expect(screen.getByText(/^360 overs in all/)).toBeTruthy();
  });

  it('needs four players a side and benches everyone after the tenth', async () => {
    await show();
    await quickAdd('Team A', 'Player 1');
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
    await fireEvent.changeText(screen.getByLabelText('Enter Team A name'), 'Kings');
    expect(screen.getByText('Pick at least 4 players to play (1 so far).')).toBeTruthy();
    for (let i = 2; i <= 11; i++) await quickAdd('Team A', `Player ${i}`);
    await sideAction('Team A', 'View Squad');
    expect(screen.getByRole('switch', { name: 'Player 10 playing' })).toBeChecked();
    expect(screen.getByRole('switch', { name: 'Player 11 playing' })).not.toBeChecked();
    await fireEvent.press(screen.getByRole('switch', { name: 'Player 11 playing' }));
    expect(screen.getAllByText('10 are already playing. Bench someone first.').length).toBeGreaterThan(0);
  });

  it('saves the days, overs a day and ground with the match, then opens scoring', async () => {
    await show();
    await fillFriendlyForm();
    await fireEvent.press(screen.getByRole('tab', { name: '3 days' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Ground,/ }));
    await fireEvent.press(await screen.findByRole('button', { name: 'MA Aziz Stadium, Chittagong' }));
    expect(within(screen.getByRole('button', { name: /^Ground,/ })).getByText('MA Aziz Stadium')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    await fireEvent.press(screen.getByRole('button', { name: 'Flip coin' }));
    await screen.findByText('Karnaphuli Kings won the toss!');
    await fireEvent.press(screen.getByRole('button', { name: 'Bat first' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start scoring' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/scorer/[id]' })));
    expect(jest.mocked(createFriendlyMatch).mock.calls[0][0]).toMatchObject({
      title: 'Test · Karnaphuli Kings vs Chattogram Strikers', match_days: 3, overs_limit: 40, venue: 'MA Aziz Stadium',
    });
    expect(jest.mocked(createFriendlyMatch).mock.calls[0][0]).not.toHaveProperty('overs_per_bowler');
  });
});
