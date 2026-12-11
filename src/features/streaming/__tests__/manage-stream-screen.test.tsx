import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import type { ReactNode } from 'react';

import { SnackbarHost } from '@/components/ui';
import { ThemeProvider } from '@/theme';

import { ManageStreamScreen } from '../screens/manage-stream-screen';

const mockOwner = 'u-owner';
const mockToken = 'a'.repeat(44) + 'beef';
let mockUserId = mockOwner;
let mockClosedAt: string | null = null;
const mockSave = jest.fn();

jest.mock('@/features/auth', () => ({ useAuth: () => ({ session: { user: { id: mockUserId } } }) }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/tournament/data/tournament-repository', () => ({
  tournamentKey: (id: string) => ['tournament', id],
  fetchTournament: async (id: string) => ({ id, name: 'Stream Cup', closedAt: mockClosedAt }),
  fetchTournamentStaff: async () => [{ user: { id: mockOwner }, role: 'owner' }, { user: { id: 'u-mod' }, role: 'moderator' }],
}));
jest.mock('../server/stream-repository', () => ({
  ...jest.requireActual('../server/stream-repository'),
  fetchStreamAdmin: async (tournamentId: string) => ({
    tournamentId, youtubeUrl: null, facebookUrl: null, isLive: false, activeMatchId: null,
    overlayState: { color: 'blue', flashes: true, milestones: true, active_graphic: null, graphic_expires_at: null },
    updatedAt: '2026-12-09T00:00:00Z', overlayToken: mockToken,
  }),
  saveStream: (...args: unknown[]) => mockSave(...args),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <ThemeProvider>
      <QueryClientProvider client={client}><ManageStreamScreen tournamentId="t-1" /><SnackbarHost /></QueryClientProvider>
    </ThemeProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUserId = mockOwner;
  mockClosedAt = null;
  mockSave.mockResolvedValue({});
});

it('is read-only for a moderator', async () => {
  mockUserId = 'u-mod';
  await show();
  expect(await screen.findByText('Only the tournament owner can manage streaming.')).toBeTruthy();
  expect(screen.queryByLabelText('YouTube live link')).toBeNull();
});

it('is read-only once the tournament is closed', async () => {
  mockClosedAt = '2026-12-01T00:00:00Z';
  await show();
  expect(await screen.findByText('This tournament is closed, so streaming can no longer be changed.')).toBeTruthy();
});

it('will not go live without a link', async () => {
  await show();
  await fireEvent(await screen.findByLabelText('Go live'), 'valueChange', true);
  await fireEvent.press(screen.getByText('Save'));
  expect(screen.getByText('Add a YouTube or Facebook link before going live.')).toBeTruthy();
  expect(mockSave).not.toHaveBeenCalled();
});

it('rejects a Facebook Group link next to the field', async () => {
  await show();
  await fireEvent.changeText(await screen.findByLabelText('Facebook Page or Profile live link'), 'https://www.facebook.com/groups/123');
  await fireEvent.press(screen.getByText('Save'));
  expect(screen.getByText(/Facebook Group links are not supported/)).toBeTruthy();
  expect(mockSave).not.toHaveBeenCalled();
});

it('saves trimmed links with the live flag', async () => {
  await show();
  await fireEvent.changeText(await screen.findByLabelText('YouTube live link'), ' https://youtu.be/dQw4w9WgXcQ ');
  await fireEvent(screen.getByLabelText('Go live'), 'valueChange', true);
  await fireEvent.press(screen.getByText('Save'));
  await waitFor(() => expect(mockSave).toHaveBeenCalledWith('t-1', {
    youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ', facebookUrl: null, isLive: true,
  }));
});

it('copies the full overlay link and says so', async () => {
  await show();
  expect(await screen.findByText('https://essportsbd.com/overlay/aaaaaa…beef')).toBeTruthy();
  await fireEvent.press(screen.getByText('Copy'));
  await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalledWith(`https://essportsbd.com/overlay/${mockToken}`));
  expect(await screen.findByText('Overlay link copied.')).toBeTruthy();
});
