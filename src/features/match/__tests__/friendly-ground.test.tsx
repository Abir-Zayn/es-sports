import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';

import { createFriendlyMatch } from '@/features/scoring/data/friendly-create';
import { ThemeProvider } from '@/theme';

import { fillFriendlyForm } from '../__fixtures__/friendly-steps';
import { FriendlySetupScreen } from '../screens/friendly-setup-screen';

const mockReplace = jest.fn();
jest.mock('@/features/scoring/data/friendly-create', () => ({
  createFriendlyMatch: jest.fn().mockResolvedValue('match-id'),
  FriendlySetupExpiredError: class FriendlySetupExpiredError extends Error {},
}));
jest.mock('@/features/tournament/data/venues-repository', () => ({
  venuesKey: ['venues'], addVenue: jest.fn().mockResolvedValue(undefined),
  fetchVenues: jest.fn().mockResolvedValue([{ city: 'Chittagong', venue: 'MA Aziz Stadium' }]),
}));
jest.mock('../server/team-image-sweep', () => ({ sweepOrphanTeamImagesDaily: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../components/saved-friendlies', () => ({ SavedFriendlies: () => null }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn().mockResolvedValue(null), setItemAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace, canGoBack: () => true }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: { user: { id: 'me' } } }) }));
jest.mock('@/features/profile/profile-provider', () => ({ useProfile: () => ({ profile: { fullName: 'Organiser Me' } }) }));

const show = () => render(
  <ThemeProvider>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}><FriendlySetupScreen /></QueryClientProvider>
  </ThemeProvider>,
);

/** Tosses and starts scoring; resolves once the match has been saved. */
async function start() {
  await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Toss' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Flip coin' }));
  await screen.findByRole('button', { name: 'Start scoring' });
  await fireEvent.press(screen.getByRole('button', { name: 'Bowl first' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Start scoring' }));
  await waitFor(() => expect(createFriendlyMatch).toHaveBeenCalledTimes(1));
}

describe('friendly match ground', () => {
  beforeEach(() => {
    jest.mocked(createFriendlyMatch).mockClear();
    mockReplace.mockReset();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it('offers a ground that can be skipped: the match saves with no venue', async () => {
    await show();
    expect(screen.getByText('Ground (optional)')).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Ground,/ })).toBeTruthy();
    await fillFriendlyForm();
    await start();
    expect(jest.mocked(createFriendlyMatch).mock.calls[0][0]).not.toHaveProperty('venue');
  });

  it('saves the picked ground with the match', async () => {
    await show();
    await fillFriendlyForm();
    await fireEvent.press(screen.getByRole('button', { name: /^Ground,/ }));
    await fireEvent.press(await screen.findByRole('button', { name: 'MA Aziz Stadium, Chittagong' }));
    await start();
    expect(jest.mocked(createFriendlyMatch).mock.calls[0][0]).toMatchObject({ venue: 'MA Aziz Stadium' });
  });
});
