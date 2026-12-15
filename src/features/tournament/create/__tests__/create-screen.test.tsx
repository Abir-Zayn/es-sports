import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import type { ReactNode } from 'react';

import CreateTournamentScreen from '@/app/tournament/create';
import { ThemeProvider } from '@/theme';

import { fetchMyTournaments, type MyTournament } from '../../data/tournament-repository';
import { emptyDraft, formatDate, localDateKey } from '../draft';
import { clearDraft, loadDraft, saveDraft } from '../draft-storage';
import { addVenue, fetchVenues } from '../../data/venues-repository';
import { loadSavedLocations, rememberLocation } from '../saved-location';
import { TournamentDraftsScreen } from '../tournament-drafts-screen';
import { currentSnackbar } from '@/components/ui/snackbar';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('../../data/tournament-repository', () => ({
  ...jest.requireActual('../../data/tournament-repository'), fetchMyTournaments: jest.fn(),
}));
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => ({}), useFocusEffect: jest.fn(), Stack: { Screen: () => null },
}));
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: { user: { id: 'organizer' } } }) }));
jest.mock('../draft-storage', () => ({ loadDraft: jest.fn(), saveDraft: jest.fn(), clearDraft: jest.fn(), draftQueryKey: (id: string) => ['tournament-draft', id] }));
jest.mock('../saved-location', () => ({ ...jest.requireActual('../saved-location'), loadSavedLocations: jest.fn(), rememberLocation: jest.fn() }));
jest.mock('../../data/venues-repository', () => ({ venuesKey: ['venues'], fetchVenues: jest.fn(), addVenue: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));
const load = jest.mocked(loadDraft);
const save = jest.mocked(saveDraft);
const clear = jest.mocked(clearDraft);
const pick = jest.mocked(ImagePicker.launchImageLibraryAsync);
const fetchMine = jest.mocked(fetchMyTournaments);
const loadLocation = jest.mocked(loadSavedLocations);
const remember = jest.mocked(rememberLocation);
const findVenues = jest.mocked(fetchVenues);
const shareVenue = jest.mocked(addVenue);
const today = localDateKey(new Date());
const valid = { ...emptyDraft, name: 'Port City Cup', city: 'Chittagong', venue: 'Main Ground', startDate: today, endDate: today };
async function show(children: ReactNode = <CreateTournamentScreen />) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}>{children}</QueryClientProvider></ThemeProvider>);
  await waitFor(() => expect(load).toHaveBeenCalled());
}

describe('create tournament form', () => {
  beforeEach(() => {
    jest.clearAllMocks(); load.mockResolvedValue(null); save.mockImplementation(async (_id, draft) => draft);
    fetchMine.mockResolvedValue([]);
    loadLocation.mockResolvedValue([]); remember.mockResolvedValue();
    findVenues.mockResolvedValue([]); shareVenue.mockResolvedValue();
    pick.mockResolvedValue({ canceled: true, assets: null });
  });
  it('shows all requested fields together, with Add teams checking the setup first', async () => {
    await show();
    expect(await screen.findByRole('button', { name: 'Add tournament cover' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add tournament profile photo' })).toBeTruthy();
    expect(screen.queryByText('Add tournament cover')).toBeNull();
    expect(screen.getByLabelText('Tournament name')).toBeTruthy();
    for (const name of ['Start date, Choose a date', 'End date, Choose a date']) {
      expect(screen.getByRole('button', { name })).toBeTruthy();
    }
    // Overs and teams are set inline, and there is no knockout format to choose.
    expect(screen.getByRole('radio', { name: '20 overs', checked: true })).toBeTruthy();
    expect(screen.getByRole('radio', { name: '8 teams', checked: true })).toBeTruthy();
    expect(screen.queryByText('Knockout type')).toBeNull();
    // Add teams publishes first, so an incomplete setup stops at the form instead of opening the teams screen.
    await fireEvent.press(screen.getByRole('button', { name: 'Add teams and staff' }));
    expect(screen.getByText('Enter a tournament name of at least 3 characters.')).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.queryByText('Continue to format')).toBeNull();
  });
  it('validates and saves the form with any number of overs', async () => {
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Save tournament draft' }));
    expect(screen.getByText('Enter a tournament name of at least 3 characters.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Tournament name'), valid.name);
    await fireEvent.press(screen.getByRole('button', { name: /^District,/ }));
    await fireEvent.press(screen.getByRole('radio', { name: valid.city }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ground or venue, ' }));
    await fireEvent.changeText(screen.getByLabelText('Search or add a ground'), ` ${valid.venue} `);
    await fireEvent.press(screen.getByRole('button', { name: `Add ${valid.venue} in ${valid.city}` }));
    expect(shareVenue).toHaveBeenCalledWith({ city: valid.city, venue: valid.venue });
    expect(remember).toHaveBeenCalledWith('organizer', { city: valid.city, venue: valid.venue });
    for (const label of ['Start date', 'End date']) {
      await fireEvent.press(screen.getByRole('button', { name: `${label}, Choose a date` }));
      await fireEvent.press(screen.getByRole('button', { name: formatDate(today) }));
    }
    await fireEvent.press(screen.getByRole('radio', { name: '12 overs' }));
    await fireEvent.press(screen.getByRole('button', { name: 'More overs' }));
    await fireEvent.press(screen.getByRole('radio', { name: '20 teams' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fewer teams' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save tournament draft' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith('organizer', { ...valid, overs: 13, teams: 19 }));
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/tournaments', params: { saved: '1' } });
    expect(remember).toHaveBeenCalledWith('organizer', expect.objectContaining({ city: valid.city, venue: valid.venue }));
  });
  it('offers the last saved location while the location is empty, and fills it on yes', async () => {
    loadLocation.mockResolvedValue([{ city: 'Sylhet', venue: 'Stadium Ground' }]);
    await show();
    expect(await screen.findByText('Sylhet · Stadium Ground')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Yes, fill it in' }));
    expect(screen.getByRole('button', { name: 'District, Sylhet' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ground or venue, Stadium Ground' })).toBeTruthy();
    expect(screen.queryByText('Use your last location?')).toBeNull();
  });
  it('hides the saved location on no and leaves the location empty', async () => {
    loadLocation.mockResolvedValue([{ city: 'Sylhet', venue: 'Stadium Ground' }]);
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'No' }));
    expect(screen.queryByText('Use your last location?')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ground or venue, ' })).toBeTruthy();
  });
  it('picks a ground another organizer added, listing the user’s own once, and clears it when the district changes', async () => {
    loadLocation.mockResolvedValue([{ city: 'Sylhet', venue: 'Stadium Ground' }]);
    findVenues.mockResolvedValue([{ city: 'Sylhet', venue: 'stadium ground' }, { city: 'Dhaka', venue: 'Abahani Field' }]);
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Ground or venue, ' }));
    expect(await screen.findByRole('button', { name: 'Abahani Field, Dhaka' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^stadium ground, Sylhet$/i })).toHaveLength(1);
    // Without a district a new ground has nowhere to go.
    await fireEvent.changeText(screen.getByLabelText('Search or add a ground'), 'New Field');
    expect(screen.queryByRole('button', { name: /^Add New Field/ })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search or add a ground'), 'abahani');
    await fireEvent.press(await screen.findByRole('button', { name: 'Abahani Field, Dhaka' }));
    expect(screen.getByRole('button', { name: 'District, Dhaka' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ground or venue, Abahani Field' })).toBeTruthy();
    expect(shareVenue).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'District, Dhaka' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Khulna' }));
    expect(screen.getByRole('button', { name: 'Ground or venue, ' })).toBeTruthy();
  });
  it('offline: lists the user’s own grounds and keeps a new one on the form', async () => {
    load.mockResolvedValue({ ...emptyDraft, city: 'Sylhet' });
    loadLocation.mockResolvedValue([{ city: 'Sylhet', venue: 'Stadium Ground' }]);
    findVenues.mockRejectedValue(new Error('offline')); shareVenue.mockRejectedValue(new Error('offline'));
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Ground or venue, ' }));
    expect(await screen.findByRole('button', { name: 'Stadium Ground, Sylhet' })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search or add a ground'), 'Tea Garden');
    await fireEvent.press(screen.getByRole('button', { name: 'Add Tea Garden in Sylhet' }));
    await waitFor(() => expect(currentSnackbar()).toMatch(/Publishing will try again/));
    expect(screen.getByRole('button', { name: 'Ground or venue, Tea Garden' })).toBeTruthy();
  });
  it('selects a cover and includes it in the saved draft', async () => {
    load.mockResolvedValue(valid);
    pick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///picked.jpg', width: 1200, height: 675 }] });
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add tournament cover' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Change tournament cover' })).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Save tournament draft' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith('organizer', { ...valid, coverUri: 'file:///picked.jpg' }));
  });
  it('selects the tournament profile photo independently of the cover', async () => {
    load.mockResolvedValue({ ...valid, coverUri: 'file:///cover.jpg' });
    pick.mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///profile.jpg', width: 600, height: 600 }] });
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add tournament profile photo' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Change tournament profile photo' })).toBeTruthy());
    expect(pick).toHaveBeenCalledWith(expect.objectContaining({ aspect: [1, 1], allowsEditing: true }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save tournament draft' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith('organizer', { ...valid, coverUri: 'file:///cover.jpg', profileUri: 'file:///profile.jpg' }));
  });
  it('preserves existing values when photo selection or saving fails', async () => {
    load.mockResolvedValue(valid); pick.mockRejectedValue(new Error('Photos unavailable')); save.mockRejectedValue(new Error('Storage unavailable'));
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add tournament cover' }));
    await waitFor(() => expect(currentSnackbar()).toMatch('Photos unavailable'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save tournament draft' }));
    await waitFor(() => expect(currentSnackbar()).toBe('Could not save your draft. Your entries are still here. Please try again.'));
    expect(screen.getByDisplayValue(valid.name)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
  it('protects unsaved changes when closing and can save an incomplete draft', async () => {
    await show();
    await fireEvent.changeText(await screen.findByLabelText('Tournament name'), 'New Cup');
    await fireEvent.press(screen.getByRole('button', { name: 'Close tournament setup' }));
    expect(screen.getByText('Keep your tournament?')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save draft and leave' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith('organizer', { ...emptyDraft, name: 'New Cup' }));
  });
  it('discards a new tournament without leaving a draft behind, even after autosave ran', async () => {
    await show();
    await fireEvent.changeText(await screen.findByLabelText('Tournament name'), 'New Cup');
    await waitFor(() => expect(save).toHaveBeenCalled(), { timeout: 3000 });
    save.mockClear();
    await fireEvent.press(screen.getByRole('button', { name: 'Close tournament setup' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(clear).toHaveBeenCalledWith('organizer'));
    expect(save).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalled();
  });
  it('discarding edits to a saved draft restores the draft as it was', async () => {
    load.mockResolvedValue(valid);
    await show();
    await fireEvent.changeText(await screen.findByLabelText('Tournament name'), 'Renamed Cup');
    await fireEvent.press(screen.getByRole('button', { name: 'Close tournament setup' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Discard' }));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(save).toHaveBeenLastCalledWith('organizer', valid);
    expect(clear).not.toHaveBeenCalled();
  });
  it('automatically saves an incomplete draft for a later session', async () => {
    await show();
    await fireEvent.changeText(await screen.findByLabelText('Tournament name'), 'New Cup');
    await waitFor(() => expect(save).toHaveBeenCalledWith('organizer', { ...emptyDraft, name: 'New Cup' }), { timeout: 3000 });
  });
  it('has no Create tournament button on the organizer desk; creation starts from the + button', async () => {
    load.mockResolvedValue(null); await show(<TournamentDraftsScreen />);
    expect(await screen.findByText('Organizer desk')).toBeTruthy();
    expect(screen.getAllByText('Your tournaments')).toHaveLength(1);
    expect(screen.queryByText('Published')).toBeNull();
    await waitFor(() => expect(load).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: 'Create tournament' })).toBeNull();
  });
  it('links the tournaments tab to creation and reopens a draft', async () => {
    load.mockResolvedValue(valid); await show(<TournamentDraftsScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: `Continue setup for ${valid.name}` }));
    expect(screen.getByText('Published')).toBeTruthy();
    expect(mockPush).toHaveBeenCalledWith('/tournament/create');
  });
  it('keeps tournament navigation separate from the owner’s delete action', async () => {
    fetchMine.mockResolvedValue([{
      id: 'cup', name: valid.name, city: valid.city, startDate: today, endDate: today, overs: valid.overs,
      teamsPlanned: valid.teams, myRole: 'owner', profileUrl: null,
    } as MyTournament]);
    await show(<TournamentDraftsScreen />);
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
