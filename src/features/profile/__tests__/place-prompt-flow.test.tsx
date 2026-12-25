import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { ThemeProvider } from '@/theme';

import { PlacePrompt } from '../components/place-prompt';
import { ProfileProvider } from '../profile-provider';
import { fetchProfile, updateProfile } from '../profile-repository';

// The real provider and prompt together: only the network is replaced.
jest.mock('../profile-repository', () => ({ fetchProfile: jest.fn(), updateProfile: jest.fn() }));
jest.mock('@/features/places/utils/use-areas', () => ({
  useAreas: () => ({ data: [{ id: 29, division: 'Chattogram', name: 'Agrabad' }], isPending: false, isError: false }),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn().mockResolvedValue(null), setItemAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('expo-router', () => ({ usePathname: () => '/home' }));
const mockSession = { user: { id: 'me', email: 'me@example.com', created_at: '' } };
jest.mock('@/features/auth', () => ({ useAuth: () => ({ session: mockSession }) }));

const TITLE = 'Where do you play from?';

it.each([
  ['a new account', '2026-12-26T09:00:00Z', 'Continue'],
  ['an existing account', '2026-11-10T09:00:00Z', 'Save'],
])('closes once the place of %s is saved', async (_who, createdAt, button) => {
  mockSession.user.created_at = createdAt;
  jest.mocked(fetchProfile).mockResolvedValue({
    fullName: 'Me', avatarUrl: null, area: null, district: null, areaId: null, role: null, battingStyle: null, bloodGroup: null, phone: null, nationalId: null,
  });
  jest.mocked(updateProfile).mockResolvedValue(undefined);
  await render(
    <ThemeProvider><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
      <ProfileProvider><PlacePrompt><Text>Other prompts</Text></PlacePrompt></ProfileProvider>
    </QueryClientProvider></ThemeProvider>,
  );
  expect(await screen.findByText(TITLE)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Division/ }));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Chattogram' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Area/ }));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Agrabad' }));
  await fireEvent.press(screen.getByRole('button', { name: button }));
  await waitFor(() => expect(screen.queryByText(TITLE)).toBeNull());
  expect(updateProfile).toHaveBeenCalledWith('me', { areaId: 29, area: 'Agrabad', district: 'Chattogram' });
  expect(screen.getByText('Other prompts')).toBeTruthy();
});
