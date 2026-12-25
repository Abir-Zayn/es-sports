import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import * as ImagePicker from 'expo-image-picker';

import { createFriendlyMatch } from '@/features/scoring/data/friendly-create';
import { searchPlayers } from '@/features/profile/server/search-players';
import { ThemeProvider } from '@/theme';
import { uploadTeamImage } from '../server/team-images';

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
jest.mock('../server/team-images', () => ({
  uploadTeamImage: jest.fn().mockResolvedValue('https://example.com/team.png'),
}));
jest.mock('@/lib/share', () => ({ shareText: jest.fn().mockResolvedValue(undefined), appLink: (path: string) => `essports://${path}` }));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-image', () => ({
  Image: ({ source }: { source: { uri: string } }) => {
    const { View } = jest.requireActual('react-native');
    return <View testID={`image-${source.uri}`} />;
  },
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace, canGoBack: () => true }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: { user: { id: 'me' } } }) }));
jest.mock('@/features/profile/profile-provider', () => ({ useProfile: () => ({ profile: { fullName: 'Organiser Me' } }) }));

async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <FriendlySetupScreen />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

const fillForm = fillFriendlyForm;

describe('friendly match setup', () => {
  beforeEach(() => {
    jest.mocked(createFriendlyMatch).mockReset().mockResolvedValue('match-id');
    mockReplace.mockReset();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it('explains what is missing instead of opening the toss', async () => {
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
    expect(screen.getByText('Fix the highlighted parts to go to the toss.')).toBeTruthy();
    expect(screen.getAllByText('Give the team a name of 2 to 30 characters.')).toHaveLength(2);
    expect(screen.queryByText('Flip coin')).toBeNull();
  });

  it('builds two squads where everyone plays until benched', async () => {
    await show();
    await fillForm();
    expect(screen.getAllByText('4 in squad')).toHaveLength(2);
    expect(screen.queryByText('Organiser Me')).toBeNull();
    await sideAction('Team A', 'View Squad');
    expect(screen.getByText('Karnaphuli Kings squad')).toBeTruthy();
    expect(screen.getByText('Organiser Me')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close karnaphuli kings squad' }));
    expect(screen.queryByText('Organiser Me')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /^Team B: (Add players|Manage squad)$/ }));
    expect(screen.queryByRole('button', { name: /^Include me\./ })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: /^View Squad\./ }));
    expect(screen.getByRole('switch', { name: 'Liton Roy playing', checked: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close chattogram strikers squad' }));
    await quickAdd('Team B', 'Reserve Player');
    expect(screen.getByText('5 in squad')).toBeTruthy();
    await sideAction('Team B', 'View Squad');
    expect(screen.getByText('Select the players in the lineup.')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Reserve Player playing', checked: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Liton Roy playing' }));
    expect(screen.getByRole('switch', { name: 'Liton Roy playing', checked: false })).toBeTruthy();
    expect(screen.queryByText('Playing')).toBeNull();
  });

  it('keeps a searched player’s profile photo when adding them to the squad', async () => {
    const avatarUrl = 'https://example.com/rafi.jpg';
    jest.mocked(searchPlayers).mockResolvedValueOnce([{ id: 'user-rafi', name: 'Rafi Hasan', area: 'Agrabad', avatarUrl }]);
    await show();
    await sideAction('Team A', 'Add Players');
    await fireEvent.changeText(screen.getByLabelText('Search players by name'), 'Rafi');
    await fireEvent.press(await screen.findByRole('button', { name: 'Select Rafi Hasan' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add 1 player' }));
    await sideAction('Team A', 'View Squad');
    expect(screen.getByText('Rafi Hasan')).toBeTruthy();
    expect(screen.getByTestId(`image-${avatarUrl}`, { includeHiddenElements: true })).toBeTruthy();
  });

  it('adds several players at once, across searches, each with the role chosen when selected', async () => {
    const found = (id: string, name: string) => [{ id, name, area: 'Agrabad', avatarUrl: null }];
    jest.mocked(searchPlayers).mockResolvedValueOnce(found('user-rafi', 'Rafi Hasan')).mockResolvedValueOnce(found('user-nayeem', 'Nayeem Islam'));
    await show();
    await sideAction('Team A', 'Add Players');
    await fireEvent.changeText(screen.getByLabelText('Search players by name'), 'Rafi');
    await fireEvent.press(await screen.findByRole('button', { name: 'Select Rafi Hasan' }));
    await fireEvent.press(screen.getByRole('tab', { name: 'Bowler' }));
    await fireEvent.changeText(screen.getByLabelText('Search players by name'), 'Nayeem');
    await fireEvent.press(await screen.findByRole('button', { name: 'Select Nayeem Islam' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add 2 players' }));
    expect(screen.getByText('2 in squad')).toBeTruthy();
    await sideAction('Team A', 'View Squad');
    expect(screen.getByText(/Batter/)).toBeTruthy();
    expect(screen.getByText(/Bowler/)).toBeTruthy();
  });

  it('hands scoring to the selected person and sends the creator to the match view', async () => {
    const scorerId = '44444444-4444-4444-8444-444444444444';
    jest.mocked(searchPlayers).mockResolvedValueOnce([{ id: scorerId, name: 'Rafi Hasan', area: null, avatarUrl: null }]);
    await show();
    await fillForm();
    await sideAction('Team B', 'Add Players');
    await fireEvent.changeText(screen.getByLabelText('Search players by name'), 'Rafi');
    await fireEvent.press(await screen.findByRole('button', { name: 'Select Rafi Hasan' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add 1 player' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Scorer: You. Change scorer' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Scorer Rafi Hasan' }));
    expect(screen.getByText('Gets a scoring link')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    await fireEvent.press(screen.getByRole('button', { name: 'Flip coin' }));
    await screen.findByText('Karnaphuli Kings won the toss!');
    await fireEvent.press(screen.getByRole('button', { name: 'Bat first' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start scoring' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    expect(mockReplace.mock.calls[0][0]).toMatchObject({ pathname: '/match/[id]' });
    expect(jest.mocked(createFriendlyMatch).mock.calls[0][2]).toEqual([scorerId]);
  });

  it('tosses, lets the winner choose, and hands the match to the scorer', async () => {
    await show();
    await fillForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    await fireEvent.press(screen.getByRole('button', { name: 'Flip coin' }));
    expect(await screen.findByText('Karnaphuli Kings won the toss!')).toBeTruthy();
    expect(screen.getByText('Karnaphuli Kings called heads; it landed heads.')).toBeTruthy();
    jest.mocked(Math.random).mockRestore();
    expect(screen.getByRole('button', { name: 'Start scoring' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Bowl first' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start scoring' }));

    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    const { params } = mockReplace.mock.calls[0][0] as { params: { id: string } };
    expect(params.id).toMatch(/^[0-9a-f]{8}-/);
    const [match, players] = jest.mocked(createFriendlyMatch).mock.calls[0];
    expect(match).toMatchObject({ id: params.id, status: 'scheduled', started_at: null, overs_limit: 6, toss_winner_side: 'a', toss_decision: 'bowl', team_b_name: 'Chattogram Strikers' });
    expect(players.filter((p) => p.in_playing_xi)).toHaveLength(8);
  });

  it('saves a one-over match with a limit per bowler, and drops the limit when it is switched off', async () => {
    await show();
    await fillForm();
    expect(screen.queryByText('A side')).toBeNull();
    const limit = () => screen.getByRole('switch', { name: 'Limit overs per bowler' });
    await fireEvent(limit(), 'valueChange', true);
    expect(screen.getByText('Up to 2 overs each')).toBeTruthy();
    await fireEvent(limit(), 'valueChange', false);
    expect(screen.getByText('No limit')).toBeTruthy();
    await fireEvent(limit(), 'valueChange', true);
    await fireEvent.press(screen.getByRole('radio', { name: '1 over' }));
    expect(screen.getByText('Up to 1 over each')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    await fireEvent.press(screen.getByRole('button', { name: 'Flip coin' }));
    await screen.findByText('Karnaphuli Kings won the toss!');
    await fireEvent.press(screen.getByRole('button', { name: 'Bat first' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start scoring' }));
    await waitFor(() => expect(createFriendlyMatch).toHaveBeenCalledTimes(1));
    expect(jest.mocked(createFriendlyMatch).mock.calls[0][0]).toMatchObject({ overs_limit: 1, overs_per_bowler: 1 });
  });

  it('lets the user type or step to any number of overs without losing the limit per bowler', async () => {
    await show();
    await fillForm();
    const overs = () => screen.getByLabelText(/^Overs, \d+$/);
    await fireEvent(screen.getByRole('switch', { name: 'Limit overs per bowler' }), 'valueChange', true);
    await fireEvent.press(screen.getByRole('button', { name: 'Raise the limit per bowler' }));
    await fireEvent(overs(), 'focus');
    await fireEvent.changeText(overs(), '');
    await fireEvent.changeText(overs(), '1');
    expect(screen.getByText('Up to 1 over each')).toBeTruthy();
    await fireEvent.changeText(overs(), '11');
    expect(screen.getByText('Up to 3 overs each')).toBeTruthy();
    await fireEvent.changeText(overs(), '99');
    expect(screen.getByLabelText('Overs, 50')).toBeTruthy();
    await fireEvent.changeText(overs(), '0');
    await fireEvent(overs(), 'blur');
    expect(screen.getByLabelText('Overs, 1').props.value).toBe('1');
    await fireEvent.press(screen.getByRole('radio', { name: '6 overs' }));
    await fireEvent.press(screen.getByRole('button', { name: 'More overs' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    await fireEvent.press(screen.getByRole('button', { name: 'Flip coin' }));
    await screen.findByText('Karnaphuli Kings won the toss!');
    await fireEvent.press(screen.getByRole('button', { name: 'Bat first' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start scoring' }));
    await waitFor(() => expect(createFriendlyMatch).toHaveBeenCalledTimes(1));
    expect(jest.mocked(createFriendlyMatch).mock.calls[0][0]).toMatchObject({ overs_limit: 7, overs_per_bowler: 3 });
  });

  it('keeps the toss open and retries the same match if saving fails', async () => {
    jest.mocked(createFriendlyMatch).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('match-id');
    await show();
    await fillForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    await fireEvent.press(screen.getByRole('button', { name: 'Flip coin' }));
    await screen.findByText('Karnaphuli Kings won the toss!');
    await fireEvent.press(screen.getByRole('button', { name: 'Bat first' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start scoring' }));
    expect(await screen.findByText('Could not save this match or its images. Check your connection and image size, then try again.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Start scoring' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    const calls = jest.mocked(createFriendlyMatch).mock.calls;
    expect(calls[0][0].id).toBe(calls[1][0].id);
  });

  it('lets each team choose an image and saves uploaded URLs with the match', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [
      { uri: 'file:///team.png', width: 100, height: 100, mimeType: 'image/png' },
    ] });
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Add Team A image' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Change Team A image' })).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Add Team B image' }));
    expect(screen.queryByLabelText('Team A colour Blue')).toBeNull();
    await fillForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
    jest.spyOn(Math, 'random').mockReturnValue(0.1);
    await fireEvent.press(screen.getByRole('button', { name: 'Flip coin' }));
    await screen.findByText('Karnaphuli Kings won the toss!');
    await fireEvent.press(screen.getByRole('button', { name: 'Bat first' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Start scoring' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledTimes(1));
    expect(jest.mocked(uploadTeamImage).mock.calls.map((call) => call[2])).toEqual(['a', 'b']);
    expect(jest.mocked(createFriendlyMatch).mock.calls[0][0]).toMatchObject({
      team_a_image_url: 'https://example.com/team.png', team_b_image_url: 'https://example.com/team.png',
    });
  });
});
