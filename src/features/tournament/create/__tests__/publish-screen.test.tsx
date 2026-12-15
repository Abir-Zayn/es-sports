import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import CreateTournamentScreen from '@/app/tournament/create';
import { ThemeProvider } from '@/theme';

import { emptyDraft, localDateKey } from '../draft';
import { addVenue } from '../../data/venues-repository';
import { loadDraft } from '../draft-storage';
import { currentSnackbar } from '@/components/ui/snackbar';

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockPublish = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('../../data/venues-repository', () => ({ venuesKey: ['venues'], fetchVenues: jest.fn(), addVenue: jest.fn() }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({}), useFocusEffect: jest.fn(), Stack: { Screen: () => null },
}));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: { user: { id: 'organizer' } } }) }));
jest.mock('../draft-storage', () => ({ loadDraft: jest.fn(), saveDraft: jest.fn(), draftQueryKey: (id: string) => ['tournament-draft', id] }));
jest.mock('../use-publish-tournament', () => {
  const { useMutation } = jest.requireActual('@tanstack/react-query');
  return { usePublishTournament: () => useMutation({ mutationFn: (draft: unknown) => mockPublish(draft) }) };
});
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));

const today = localDateKey(new Date());
const valid = { ...emptyDraft, name: 'Port City Cup', city: 'Chattogram', venue: 'Main Ground', startDate: today, endDate: today };

async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}><CreateTournamentScreen /></QueryClientProvider></ThemeProvider>);
  await waitFor(() => expect(loadDraft).toHaveBeenCalled());
}

const openFormat = async () => { await fireEvent.press(await screen.findByRole('button', { name: 'Next' })); };

describe('publishing from the create screen', () => {
  beforeEach(() => { jest.clearAllMocks(); jest.mocked(loadDraft).mockResolvedValue(null); jest.mocked(addVenue).mockRejectedValue(new Error('offline')); });

  it('refuses a deadline after the start before the server is called', async () => {
    jest.mocked(loadDraft).mockResolvedValue({ ...valid, registrationDeadline: '2999-01-01' });
    await show();
    await openFormat();
    await fireEvent.press(screen.getByRole('button', { name: 'Publish' }));
    expect(screen.getByText('Registrations must close by the start date.')).toBeTruthy();
    expect(mockPublish).not.toHaveBeenCalled();
  });

  it('publishes a complete draft and opens the new tournament by its id', async () => {
    jest.mocked(loadDraft).mockResolvedValue(valid);
    mockPublish.mockResolvedValue('f5c00000-0000-4000-8000-000000000001');
    await show();
    await openFormat();
    await fireEvent.press(await screen.findByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(mockPublish).toHaveBeenCalledWith(valid));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({ pathname: '/tournament/[id]', params: { id: 'f5c00000-0000-4000-8000-000000000001' } }));
    expect(addVenue).toHaveBeenCalledWith({ city: valid.city, venue: valid.venue });
  });

  it('publishes before Add teams, so the Teams screen works on the real tournament', async () => {
    jest.mocked(loadDraft).mockResolvedValue(valid);
    mockPublish.mockResolvedValue('f5c00000-0000-4000-8000-000000000001');
    await show();
    await openFormat();
    await fireEvent.press(await screen.findByRole('button', { name: 'Publish and add teams' }));
    await waitFor(() => expect(mockPublish).toHaveBeenCalledWith(valid));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith({ pathname: '/tournament/add-teams', params: { tournamentId: 'f5c00000-0000-4000-8000-000000000001' } }));
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/tournament/[id]', params: { id: 'f5c00000-0000-4000-8000-000000000001' } });
  });

  it('keeps the form and says why when the server refuses', async () => {
    jest.mocked(loadDraft).mockResolvedValue(valid);
    mockPublish.mockRejectedValue(Object.assign(new Error('x'), { code: '22023' }));
    await show();
    await openFormat();
    await fireEvent.press(await screen.findByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(currentSnackbar()).toMatch(/Check the details/));
    expect(mockReplace).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Back to details' }));
    expect(screen.getByLabelText('Tournament name').props.value).toBe('Port City Cup');
    expect(addVenue).not.toHaveBeenCalled();
  });
});
