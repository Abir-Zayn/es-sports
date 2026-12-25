import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import { loadLinkedAccounts } from '@/features/auth';
import { ThemeProvider } from '@/theme';

import { EditProfileScreen } from '../edit-profile-screen';
import { sampleProfile } from '../__fixtures__/sample-profile';
import { ProfileScreen } from '../profile-screen';
import { SettingsScreen } from '../settings-screen';

const mockPush = jest.fn();
const mockSaveProfile = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  usePreventRemove: () => jest.fn(),
}));
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('@/components/navigation/bottom-nav', () => ({ BOTTOM_NAV_CLEARANCE: 100 }));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: { user: { id: 'u1', email: 'player@example.com' } } }) }));
jest.mock('@/features/places/utils/use-areas', () => ({
  useAreas: () => ({ data: [{ id: 1, division: 'Dhaka', name: 'Monipur' }, { id: 7, division: 'Chattogram', name: 'Halishahar' }], isPending: false, isError: false }),
}));
jest.mock('@/features/auth/server/sign-out', () => ({ signOut: jest.fn() }));
jest.mock('@/features/auth/server/google-auth', () => ({ linkGoogleAccount: jest.fn(), signInWithGoogle: jest.fn() }));
jest.mock('@/features/auth/server/linked-accounts', () => ({ loadLinkedAccounts: jest.fn() }));
jest.mock('@/features/profile/profile-provider', () => ({
  useProfile: () => ({
    ...jest.requireActual('../__fixtures__/sample-profile').sampleProfile,
    status: 'ready',
    reload: jest.fn(),
    saveProfile: mockSaveProfile,
    importFromProvider: jest.fn(),
  }),
}));

const mockCareer = {
  status: 'ready' as 'loading' | 'ready' | 'error',
  batting: { matches: 7, innings: 6, runs: 312, highest: '78*', average: '52.0', strikeRate: '118.2', fifties: 2, hundreds: 0 },
  bowling: { matches: 7, overs: '12.3', wickets: 9, best: '3/14', economy: '6.1', average: '17.0', threeW: 1, fiveW: 0 },
  recent: [{ id: 'm1', date: '22 Oct', opponent: 'vs Titans', bat: '45 (30)', won: true }],
  teams: [], memberTeams: [], reload: jest.fn(),
  allTeams: [{ short: 'STR', name: 'Strikers', tone: 'blue' }, { short: 'TIT', name: 'Titans', tone: 'yellow' }, { short: 'LIO', name: 'Lions', tone: 'neutral' }],
};
jest.mock('../career/use-career', () => ({ useCareer: () => mockCareer }));

const linked = jest.mocked(loadLinkedAccounts);
const withTheme = async (ui: ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);

describe('profile screens render without errors', () => {
  it('Settings, with Google linked', async () => {
    linked.mockResolvedValue({ ok: true, accounts: { hasEmail: true, google: { fullName: 'Tanvir', avatarUrl: 'https://x/a.jpg' } } });
    await withTheme(<SettingsScreen />);
    await waitFor(() => expect(screen.getByText('Linked')).toBeTruthy());
    for (const title of ['Change password', 'Google', 'Notifications', 'Terms and Conditions', 'Privacy Policy', 'Version', 'Log out']) {
      expect(screen.getByText(title)).toBeTruthy();
    }
    await fireEvent.press(screen.getByRole('button', { name: 'Manage Account' }));
    expect(mockPush).toHaveBeenCalledWith('/manage-account');
    // The sign-in email row is also called "Email", so the account list has two.
    expect(screen.getAllByText('Email')).toHaveLength(2);
    // Every tile is in one list.
    expect(screen.getAllByRole('button', { name: 'Notifications' })).toHaveLength(1);
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(screen.queryByText('Email and password')).toBeNull();
    expect(screen.queryByText('Legal')).toBeNull();
    expect(screen.queryByText('About')).toBeNull();
    expect(screen.getByLabelText('Import name and photo from Google')).toBeTruthy();
    expect(screen.queryByText(/Added your name/)).toBeNull();
    // The groups have no heading, and the appearance switch has no visible title or icon.
    expect(screen.queryByText('Connected Accounts')).toBeNull();
    expect(screen.queryByText('Preferences')).toBeNull();
    expect(screen.queryByText('Appearance')).toBeNull();
    expect(screen.getByText('Appearance follows your device settings.')).toBeTruthy();
  });

  it('Settings, with Google not linked, offers Link and no import button', async () => {
    linked.mockResolvedValue({ ok: true, accounts: { hasEmail: true, google: null } });
    await withTheme(<SettingsScreen />);
    await waitFor(() => expect(screen.getByText('Link')).toBeTruthy());
    expect(screen.queryByLabelText('Import name and photo from Google')).toBeNull();
  });

  it('Settings shows a failure to load linked accounts', async () => {
    linked.mockResolvedValue({ ok: false, message: 'Couldn’t load your linked accounts.' });
    await withTheme(<SettingsScreen />);
    await waitFor(() => expect(screen.getByText('Couldn’t load your linked accounts.')).toBeTruthy());
  });

  it('Profile tab', async () => {
    await withTheme(<ProfileScreen />);
    expect(screen.getByText(sampleProfile.profile.fullName)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Personal Information' })).toBeTruthy();
    expect(screen.queryByText('Personal info')).toBeNull();
    expect(screen.getByRole('button', { name: 'Join a team' })).toBeTruthy();
    expect(screen.queryByText('Playing Style')).toBeNull();
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeTruthy();
  });

  it('Profile tab renders team tiles for member teams', async () => {
    mockCareer.memberTeams = [
      { id: 't1', name: 'Strikers', shortName: 'STR', tone: 'blue', logoUrl: null, myRole: 'owner' },
    ] as unknown as typeof mockCareer.memberTeams;
    await withTheme(<ProfileScreen />);
    expect(screen.getByRole('button', { name: 'Strikers, Owner' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Join a team' })).toBeTruthy();
    mockCareer.memberTeams = [];
  });

  it('Profile tab shows the real matches, runs, wickets and teams', async () => {
    mockCareer.status = 'ready';
    await withTheme(<ProfileScreen />);
    expect(screen.getAllByLabelText('Matches 7').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Runs 312').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Wickets 9').length).toBeGreaterThan(0);
    expect(screen.getByLabelText('Teams 3')).toBeTruthy();
    expect(screen.getByText('Bat 45 (30)')).toBeTruthy();
  });

  it('switches career figures with the batting and bowling icon tabs', async () => {
    await withTheme(<ProfileScreen />);
    expect(screen.getByRole('tab', { name: 'Batting' }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByRole('tab', { name: 'Bowling' }));
    expect(screen.getByRole('tab', { name: 'Bowling' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText('Best 3/14')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Batting' }));
    expect(screen.getByLabelText('Highest 78*')).toBeTruthy();
  });

  it('Profile tab says when the match figures could not load', async () => {
    mockCareer.status = 'error';
    await withTheme(<ProfileScreen />);
    expect(screen.getByText('Couldn’t load your match figures.')).toBeTruthy();
    mockCareer.status = 'ready';
  });

  it('Edit profile', async () => {
    await withTheme(<EditProfileScreen />);
    expect(screen.getByText('Edit Profile')).toBeTruthy();
    expect(screen.getByText('Batsman')).toBeTruthy();
    expect(screen.getByText('Blood group')).toBeTruthy();
  });

  it('Edit profile asks for an area of the new division before saving', async () => {
    await withTheme(<EditProfileScreen />);
    await fireEvent.press(screen.getByRole('button', { name: /^Division/ }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Dhaka' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Choose your area too.')).toBeTruthy();
    expect(mockSaveProfile).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: /^Area/ }));
    // Only the chosen division's areas are offered.
    expect(screen.queryByRole('radio', { name: 'Halishahar' })).toBeNull();
    await fireEvent.press(await screen.findByRole('radio', { name: 'Monipur' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(mockSaveProfile).toHaveBeenCalledWith(
      expect.objectContaining({ area: { id: 1, division: 'Dhaka', name: 'Monipur' } }), null));
  });
});
