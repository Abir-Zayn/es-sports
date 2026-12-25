import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { Text } from 'react-native';

import { ThemeProvider } from '@/theme';

import { PlacePrompt } from '../components/place-prompt';

const mockAreas = { isError: false };
jest.mock('@/features/places/utils/use-areas', () => ({
  useAreas: () => ({ refetch: jest.fn(), data: [{ id: 1, division: 'Dhaka', name: 'Monipur' }, { id: 7, division: 'Chattogram', name: 'Halishahar' }], isPending: false, isError: mockAreas.isError }),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));
let mockPath = '/home';
jest.mock('expo-router', () => ({ usePathname: () => mockPath }));
const mockProfile = { profile: { id: 'me' } as { id: string; areaId?: number }, status: 'ready', savePlace: jest.fn() };
jest.mock('../profile-provider', () => ({ useProfile: () => mockProfile }));

let mockCreatedAt = '2026-11-01T00:00:00Z';
jest.mock('@/features/auth', () => ({ useAuth: () => ({ session: { user: { id: 'me', created_at: mockCreatedAt } } }) }));

const getItem = jest.mocked(SecureStore.getItemAsync);
const setItem = jest.mocked(SecureStore.setItemAsync);
const TITLE = 'Where do you play from?';
async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}><PlacePrompt><Text>Other prompts</Text></PlacePrompt></QueryClientProvider></ThemeProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPath = '/home';
  mockAreas.isError = false;
  mockCreatedAt = '2026-11-01T00:00:00Z';
  mockProfile.status = 'ready';
  mockProfile.profile = { id: 'me' };
  mockProfile.savePlace.mockResolvedValue(undefined);
  getItem.mockResolvedValue(null);
  setItem.mockResolvedValue(undefined);
});

it('saves the picked area and does not ask again', async () => {
  await show();
  expect(await screen.findByText(TITLE)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: /^Division/ }));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Dhaka' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Area/ }));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Monipur' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(mockProfile.savePlace).toHaveBeenCalledWith({ id: 1, division: 'Dhaka', name: 'Monipur' }));
  await waitFor(() => expect(setItem).toHaveBeenCalledWith('place-prompt-v1.me', '1'));
});

it('can be skipped, which is remembered', async () => {
  await show();
  await fireEvent.press(await screen.findByText('Not now'));
  expect(setItem).toHaveBeenCalledWith('place-prompt-v1.me', '1');
  expect(mockProfile.savePlace).not.toHaveBeenCalled();
});

it('stays open with a message when saving fails', async () => {
  mockProfile.savePlace.mockRejectedValue(new Error('offline'));
  await show();
  await fireEvent.press(await screen.findByRole('button', { name: /^Division/ }));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Dhaka' }));
  await fireEvent.press(screen.getByRole('button', { name: /^Area/ }));
  await fireEvent.press(await screen.findByRole('radio', { name: 'Monipur' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
  expect(screen.getByText(TITLE)).toBeTruthy();
  expect(setItem).not.toHaveBeenCalled();
});

it.each([
  ['the profile has an area', () => { mockProfile.profile = { id: 'me', areaId: 7 }; }],
  ['it was already asked', () => { getItem.mockResolvedValue('1'); }],
  ['another screen is open', () => { mockPath = '/leaderboards'; }],
])('does not ask when %s', async (_why, arrange) => {
  arrange();
  await show();
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(screen.queryByText(TITLE)).toBeNull();
});

describe('for a new account', () => {
  beforeEach(() => { mockCreatedAt = '2026-12-26T09:00:00Z'; });

  async function pick() {
    await fireEvent.press(await screen.findByRole('button', { name: /^Division/ }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Dhaka' }));
    await fireEvent.press(screen.getByRole('button', { name: /^Area/ }));
    await fireEvent.press(await screen.findByRole('radio', { name: 'Monipur' }));
  }

  it('must be answered, on any screen, before the other prompts', async () => {
    // Even if it was skipped on this device before.
    getItem.mockResolvedValue('1');
    mockPath = '/claim/abc';
    await show();
    expect(await screen.findByText(TITLE)).toBeTruthy();
    expect(screen.queryByText('Not now')).toBeNull();
    expect(screen.queryByLabelText(/^Close/)).toBeNull();
    expect(screen.queryByText('Other prompts')).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await pick();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(mockProfile.savePlace).toHaveBeenCalledWith({ id: 1, division: 'Dhaka', name: 'Monipur' }));
  });

  it('can be left for later when the place cannot be saved, without being remembered as answered', async () => {
    mockProfile.savePlace.mockRejectedValue(new Error('offline'));
    await show();
    await pick();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await fireEvent.press(await screen.findByText('Not now'));
    expect(await screen.findByText('Other prompts')).toBeTruthy();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('can be left for later when the areas cannot be loaded', async () => {
    mockAreas.isError = true;
    await show();
    expect(await screen.findByText('Not now')).toBeTruthy();
  });

  it('holds the other prompts while the profile loads, and lets them through once a place is known', async () => {
    mockProfile.status = 'loading';
    await show();
    expect(screen.queryByText('Other prompts')).toBeNull();
    mockProfile.status = 'ready';
    mockProfile.profile = { id: 'me', areaId: 7 };
    await show();
    expect(screen.getByText('Other prompts')).toBeTruthy();
    expect(screen.queryByText(TITLE)).toBeNull();
  });
});

it('never holds the other prompts back for an older account', async () => {
  await show();
  expect(await screen.findByText(TITLE)).toBeTruthy();
  expect(screen.getByText('Other prompts')).toBeTruthy();
});
