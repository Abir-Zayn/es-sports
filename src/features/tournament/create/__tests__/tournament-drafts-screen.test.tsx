import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ThemeProvider } from '@/theme';

import { fetchMyTournaments, type MyTournament } from '../../data/tournament-repository';
import { emptyDraft, localDateKey } from '../draft';
import { loadDraft } from '../draft-storage';
import { TournamentDraftsScreen } from '../tournament-drafts-screen';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('../../data/tournament-repository', () => ({
  ...jest.requireActual('../../data/tournament-repository'), fetchMyTournaments: jest.fn(),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useFocusEffect: jest.fn() }));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: { user: { id: 'organizer' } } }) }));
jest.mock('../draft-storage', () => ({ loadDraft: jest.fn(), clearDraft: jest.fn(), draftQueryKey: (id: string) => ['tournament-draft', id] }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));
const load = jest.mocked(loadDraft);
const fetchMine = jest.mocked(fetchMyTournaments);
const today = localDateKey(new Date());
const valid = { ...emptyDraft, name: 'Port City Cup', city: 'Chittagong', venue: 'Main Ground', startDate: today, endDate: today };
async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}><TournamentDraftsScreen /></QueryClientProvider></ThemeProvider>);
  await waitFor(() => expect(load).toHaveBeenCalled());
}

describe('organizer desk', () => {
  beforeEach(() => { jest.clearAllMocks(); load.mockResolvedValue(null); fetchMine.mockResolvedValue([]); });
  it('has no Create tournament button on the organizer desk; creation starts from the + button', async () => {
    load.mockResolvedValue(null); await show();
    expect(await screen.findByText('Organizer desk')).toBeTruthy();
    expect(screen.getAllByText('Your tournaments')).toHaveLength(1);
    expect(screen.queryByText('Published')).toBeNull();
    await waitFor(() => expect(load).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Create tournament' })).toBeNull();
  });
  it('links the tournaments tab to creation and reopens a draft', async () => {
    load.mockResolvedValue(valid); await show();
    await fireEvent.press(await screen.findByRole('button', { name: `Continue setup for ${valid.name}` }));
    expect(screen.getByText('Published')).toBeTruthy();
    expect(mockPush).toHaveBeenCalledWith('/tournament/create');
    expect(screen.getByText('Draft')).toBeTruthy();
    expect(screen.getByRole('button', { name: `Delete ${valid.name}` })).toBeTruthy();
  });
  it('shows an empty draft without a place or dates', async () => {
    load.mockResolvedValue(emptyDraft); await show();
    expect(await screen.findByRole('button', { name: 'Continue setup for Untitled tournament' })).toBeTruthy();
    expect(screen.getByText('No place or dates yet')).toBeTruthy();
  });
  it('keeps tournament navigation separate from the owner’s delete action', async () => {
    fetchMine.mockResolvedValue([{
      id: 'cup', name: valid.name, city: valid.city, startDate: today, endDate: today, overs: valid.overs,
      teamsPlanned: valid.teams, myRole: 'owner', profileUrl: null,
    } as MyTournament]);
    await show();
    const open = await screen.findByRole('button', { name: `Open ${valid.name}` });
    expect(within(open).queryByRole('button', { name: `Delete ${valid.name}` })).toBeNull();
    expect(within(open).getByText('In progress')).toBeTruthy();
    expect(within(open).queryByText(/Moderator/)).toBeNull();
    await fireEvent.press(open);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/tournament/[id]', params: { id: 'cup' } });
    mockPush.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: `Delete ${valid.name}` }));
    expect(await screen.findByText('Delete tournament?')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });
});
