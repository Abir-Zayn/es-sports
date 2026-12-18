import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ThemeProvider } from '@/theme';

import { fake } from '../../__fixtures__/supabase-fake';
import { ServerSquadScreen } from '../server/server-squad-screen';
import { fetchServerSquad, squadSaveProblem } from '../server/squad-server';
import { currentSnackbar } from '@/components/ui/snackbar';

jest.mock('@/lib/supabase', () => ({ supabase: jest.requireActual('../../__fixtures__/supabase-fake').fake }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: { user: { id: 'me' } } }) }));

const T = 'f5c00000-0000-4000-8000-000000000001';
const profile = (name: string) => ({ full_name: name, area: null, avatar_url: null });
const member = (id: string, name: string, role: string, availability = 'available') => (
  { profile_id: id, role, is_captain: false, availability, profiles: profile(name) }
);

function seed(myRole = 'owner') {
  fake.results.tournaments = {
    data: {
      id: T, owner_id: 'org', name: 'Port City Cup', city: 'Chattogram', venue: 'Main Ground', start_date: '2999-11-10', end_date: '2999-11-12',
      match_format: 'T20', competition: 'league', teams_planned: 4, ball: 'Tennis', side_format: 'gully_6', players_per_side: 6, min_squad: 3,
      max_squad: 3, registration_opens: null, registration_deadline: null, profile_url: null,
    },
    error: null,
  };
  fake.results.tournament_teams = { data: [{ team_id: 'a', teams: { name: 'Alpha' } }, { team_id: 'b', teams: { name: 'Bravo' } }], error: null };
  fake.results.team_members = {
    data: [member('me', 'Lonicav', myRole), member('p1', 'Abir', 'player', 'injured'), member('p2', 'Rafi', 'player'),
      member('p3', 'Nayeem', 'player'), member('s1', 'Coach', 'staff')],
    error: null,
  };
  fake.results.tournament_squads = { data: [{ team_id: 'a', profile_id: 'me' }, { team_id: 'b', profile_id: 'p3' }], error: null };
}

async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}><ServerSquadScreen tournamentId={T} teamId="a" /></QueryClientProvider></ThemeProvider>);
  await screen.findByText('Port City Cup');
}

beforeEach(() => { jest.clearAllMocks(); fake.reset(); seed(); });

describe('reading a server squad', () => {
  it('lists members but never staff, with the saved squad and who another team already has', async () => {
    const squad = await fetchServerSquad(T, 'a', 'me');
    expect(squad).toMatchObject({ teamName: 'Alpha', minSquad: 3, maxSquad: 3, selectedIds: ['me'], myRole: 'owner' });
    expect(squad?.candidates.map((c) => `${c.name}:${c.availability}:${c.takenBy ?? '-'}`)).toEqual([
      'Lonicav:available:-', 'Abir:injured:-', 'Nayeem:available:Bravo', 'Rafi:available:-',
    ]);
  });

  it('is null once the team has left the tournament', async () => {
    fake.results.tournament_teams = { data: [{ team_id: 'b', teams: { name: 'Bravo' } }], error: null };
    expect(await fetchServerSquad(T, 'a', 'me')).toBeNull();
  });

  it('refuses a squad over the maximum or with a player another team has', async () => {
    const squad = await fetchServerSquad(T, 'a', 'me');
    if (!squad) throw new Error('no squad');
    expect(squadSaveProblem(squad, ['me', 'p1'])).toBeNull();
    expect(squadSaveProblem(squad, ['me', 'p1', 'p2', 'x'])).toMatch('at most 3');
    expect(squadSaveProblem(squad, ['p3'])).toMatch('Nayeem is already in the Bravo squad');
  });
});

describe('the squad screen', () => {
  it('shows the shortfall, hides unselected members, and saves the updated squad in one call', async () => {
    await show();
    expect(screen.getByText('1/3 players')).toBeTruthy();
    expect(screen.getByText('Needs 2 more to reach the minimum of 3.')).toBeTruthy();
    expect(screen.queryByText('Abir')).toBeNull();
    expect(screen.queryByText('Other team members')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Take Lonicav out of the squad' }));
    expect(screen.getByText('0/3 players')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save squad' }));
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('set_tournament_squad', { p_tournament: T, p_team: 'a', p_players: [] }));
  });

  it('says plainly when the server finds a clash', async () => {
    fake.rpcResult = { data: null, error: { code: 'ET002', message: 'raw' } };
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Take Lonicav out of the squad' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save squad' }));
    await waitFor(() => expect(currentSnackbar()).toMatch(/already plays for another team/));
  });

  it('is read-only for a plain player', async () => {
    seed('player');
    await show();
    expect(screen.getByText('Only the team owner or an admin can change the squad.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Save squad' })).toBeNull();
    expect(screen.queryByRole('button', { name: /to the squad/ })).toBeNull();
  });

  it('lets the tournament owner add multiple players straight to the team and squad', async () => {
    seed('player');
    (fake.results.tournaments.data as { owner_id: string }).owner_id = 'me';
    fake.results.profiles = {
      data: [
        { id: 'u9', full_name: 'Mehedi', area: null, avatar_url: null },
        { id: 'u10', full_name: 'Tariq', area: null, avatar_url: null },
        { id: 'u11', full_name: 'Sabbir', area: null, avatar_url: null },
        { id: 'p3', full_name: 'Nayeem', area: null, avatar_url: null },
      ],
      error: null,
    };
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Add players' }));
    expect(await screen.findByLabelText('Nayeem is booked in Bravo')).toBeTruthy();
    expect(screen.getByText('In Bravo')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Select Nayeem' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Select Mehedi' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Select Tariq' }));
    expect(screen.getByText('2 of 2 selected')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Select Sabbir' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Add 2 players' }));
    await waitFor(() => {
      expect(fake.rpc).toHaveBeenCalledWith('add_tournament_squad_player', { p_tournament: T, p_team: 'a', p_profile: 'u9' });
      expect(fake.rpc).toHaveBeenCalledWith('add_tournament_squad_player', { p_tournament: T, p_team: 'a', p_profile: 'u10' });
    });
  });

  it('removes a player from the squad list when removed and saved', async () => {
    await show();
    expect(screen.getByText('1/3 players')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Take Lonicav out of the squad' }));
    expect(screen.getByText('0/3 players')).toBeTruthy();
    expect(screen.getByText('No players in the squad yet.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Save squad' }));
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('set_tournament_squad', { p_tournament: T, p_team: 'a', p_players: [] }));
  });

  it('shows no add button to a team owner who does not run the tournament', async () => {
    await show();
    expect(screen.queryByRole('button', { name: 'Add players' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Quick add' })).toBeTruthy();
  });

  it('quick adds a player by generating an invite code and opens the share sheet', async () => {
    fake.rpcResult = {
      data: [{
        id: 'inv-1', code: 'K7M9P2QR', team_name: 'Alpha', context_name: 'Port City Cup',
        guest_name: 'Liton Roy', guest_role: 'Batter', expires_at: '2099-01-01T00:00:00Z',
      }],
      error: null,
    };
    await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Quick add' }));
    await fireEvent.changeText(screen.getByLabelText('Player name'), 'Liton Roy');
    await fireEvent.press(screen.getByRole('button', { name: 'Add & get invite link' }));
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('create_player_invite', expect.objectContaining({
      p_scope: 'tournament_squad',
      p_tournament_id: T,
      p_team_id: 'a',
      p_guest_name: 'Liton Roy',
    })));
    expect(await screen.findByText('K7M9-P2QR')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Share via apps' })).toBeTruthy();
  });
});
