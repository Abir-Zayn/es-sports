import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { resetRosters } from '../../roster/roster-repository';
import { ClaimScreen } from '../claim-screen';
import { sampleRosters } from '../../roster/__fixtures__/sample-rosters';

let mockToken = 'claim-hsf-p2';
let mockSession: { user: { id: string } } | null = { user: { id: 'u-liton' } };
const mockReplace = jest.fn();
const mockRpc = jest.fn();

jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: mockReplace, canGoBack: () => true }),
  useLocalSearchParams: () => ({ token: mockToken }),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@/features/auth/components/auth-provider', () => ({ useAuth: () => ({ session: mockSession }) }));
jest.mock('@/features/profile/profile-provider', () => ({ useProfile: () => ({ profile: { fullName: 'Liton Roy' } }) }));

async function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  await render(
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <ClaimScreen />
      </QueryClientProvider>
    </ThemeProvider>,
  );
}

describe('claiming a guest profile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetRosters(sampleRosters());
    mockToken = 'claim-hsf-p2';
    mockSession = { user: { id: 'u-liton' } };
    mockRpc.mockResolvedValue({ data: [], error: null });
  });

  it('shows the local draft guest profile and claims it', async () => {
    await show();
    expect(await screen.findByText('Bowler for Halishahar Strikers in HSF Premier League 2026')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'This is me, claim it' }));
    expect(await screen.findByText('Profile claimed. Matches for Halishahar Strikers now count on your career.')).toBeTruthy();
  });

  it('explains an unknown invite code', async () => {
    mockToken = 'NOPE9999';
    await show();
    expect(await screen.findByText('This invite code was not found. Ask your teammate to send a new one.')).toBeTruthy();
  });

  it('previews and claims a server player invite when signed in', async () => {
    mockToken = 'K7M9P2QR';
    mockRpc.mockImplementation((fn: string) => {
      if (fn === 'preview_player_invite') {
        return Promise.resolve({
          data: [{
            code: 'K7M9P2QR', scope: 'tournament_squad', inviter_name: 'Karim', team_name: 'Dhaka Strikers',
            context_name: 'Mirpur Cup', guest_name: 'Liton Roy', guest_role: 'Batter', status: 'pending',
            expires_at: '2099-01-01T00:00:00Z', claimed_by_me: false,
          }],
          error: null,
        });
      }
      return Promise.resolve({
        data: [{
          code: 'K7M9P2QR', scope: 'tournament_squad', team_name: 'Dhaka Strikers', context_name: 'Mirpur Cup',
          guest_name: 'Liton Roy', guest_role: 'Batter', tournament_id: 't1', team_id: 'tm1', match_id: null,
        }],
        error: null,
      });
    });

    await show();
    expect(await screen.findByText('Karim invited you to join Dhaka Strikers')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Accept & join squad' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('claim_player_invite', { p_code: 'K7M9P2QR' }));
    expect(await screen.findByText(/You joined Dhaka Strikers/)).toBeTruthy();
  });

  it('prompts a signed-out visitor to sign in and preserves the invite code', async () => {
    mockSession = null;
    mockToken = 'K7M9P2QR';
    mockRpc.mockResolvedValue({
      data: [{
        code: 'K7M9P2QR', scope: 'friendly_match', inviter_name: 'Karim', team_name: 'Dhaka Strikers',
        context_name: 'Mirpur', guest_name: 'Liton Roy', guest_role: 'Bowler', status: 'pending',
        expires_at: '2099-01-01T00:00:00Z', claimed_by_me: false,
      }],
      error: null,
    });

    await show();
    expect(await screen.findByText('Karim invited you to join Dhaka Strikers')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in to join' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
  });
});
