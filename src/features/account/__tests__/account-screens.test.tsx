import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { AccountRecoveryScreen } from '../screens/account-recovery-screen';
import { ManageAccountScreen } from '../screens/manage-account-screen';
import { isAccountActive } from '../server/account';

const mockUserId = '42000000-0000-4000-8000-000000000001';
const mockSignOut = jest.fn();
const mockPush = jest.fn();
const mockRpc = jest.fn();

jest.mock('@/features/auth', () => ({
  useAuth: () => ({ session: { user: { id: mockUserId } } }),
  signOut: () => mockSignOut(),
}));
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => ({ abortSignal: () => mockRpc(...args) }) } }));
jest.mock('expo-router', () => ({ Stack: { Screen: () => null }, Redirect: () => null, useRouter: () => ({ push: mockPush }) }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: jest.requireActual('react-native').View }));

const active = {
  status: 'active', reactivated: false, remainingDays: null, participating: false, liveMatch: null,
  ownedTeam: null, ownedTournament: null,
};
let mockState: Omit<typeof active, 'remainingDays' | 'ownedTeam' | 'liveMatch'> & {
  remainingDays: number | null; ownedTeam: string | null; liveMatch: string | null;
};

async function show(recovery = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  await render(
    <ThemeProvider>
      <QueryClientProvider client={client}>{recovery ? <AccountRecoveryScreen /> : <ManageAccountScreen />}</QueryClientProvider>
    </ThemeProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  mockState = { ...active };
  mockSignOut.mockResolvedValue({ ok: true });
  mockRpc.mockImplementation(async (name, args) => {
    if (name === 'account_state') return { data: mockState, error: null };
    if (args.p_action === 'restore') mockState = { ...active };
    return { data: null, error: null };
  });
});

test('selects a deactivation duration and signs out after the server accepts', async () => {
  await show();
  await fireEvent.press(await screen.findByRole('radio', { name: '90 days' }));
  expect(screen.getByRole('radio', { name: '90 days' })).toBeChecked();
  await fireEvent.press(screen.getByRole('button', { name: 'Temporarily deactivate' }));
  await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
  expect(mockRpc).toHaveBeenCalledWith('change_account', { p_action: 'deactivate', p_days: 90 });
});

test('blocks deactivation during ongoing tournament play but lets the player confirm deletion', async () => {
  mockState.participating = true;
  await show();
  expect(await screen.findByRole('button', { name: 'Temporarily deactivate' })).toBeDisabled();
  await fireEvent.press(screen.getByRole('button', { name: 'Permanently delete account' }));
  expect(screen.getByText(/removed from active or upcoming squads/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Schedule permanent deletion' })).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE');
  await fireEvent.press(screen.getByRole('button', { name: 'Schedule permanent deletion' }));
  await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
  expect(mockRpc).toHaveBeenCalledWith('change_account', { p_action: 'delete', p_confirm: 'DELETE' });
});

test('shows owners a management link and discloses the fallback', async () => {
  mockState.ownedTeam = mockUserId;
  await show();
  await fireEvent.press(await screen.findByRole('button', { name: 'Permanently delete account' }));
  expect(screen.getByText(/team or tournament will be archived/)).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Open team management' }));
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/team/[id]/manage', params: { id: mockUserId } });
});

test('offers restore or logout within grace and refetches account status after restoring', async () => {
  mockState = { ...active, status: 'pending_deletion', remainingDays: 12 };
  await show(true);
  expect(await screen.findByText('Days left to restore your account: 12.')).toBeTruthy();
  expect(screen.getByRole('button', { name: /log out/i })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Cancel deletion and restore account' }));
  await waitFor(() => expect(mockRpc).toHaveBeenLastCalledWith('account_state'));
  expect(mockRpc).toHaveBeenCalledWith('change_account', { p_action: 'restore' });
});

test('does not offer restore after the deadline', async () => {
  mockState = { ...active, status: 'pending_deletion', remainingDays: 0 };
  await show(true);
  expect(await screen.findByText(/recovery period has ended/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Cancel deletion and restore account' })).toBeNull();
});

test('trims trailing whitespace when confirming permanent deletion', async () => {
  await show();
  await fireEvent.press(await screen.findByRole('button', { name: 'Permanently delete account' }));
  await fireEvent.changeText(screen.getByLabelText('Type DELETE to confirm'), 'DELETE ');
  await fireEvent.press(screen.getByRole('button', { name: 'Schedule permanent deletion' }));
  await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
  expect(mockRpc).toHaveBeenCalledWith('change_account', { p_action: 'delete', p_confirm: 'DELETE' });
});

test('signs out automatically when account_state returns a revoked session error', async () => {
  mockRpc.mockResolvedValueOnce({ data: null, error: { code: '42501', message: 'Sign in again' } });
  await show(true);
  await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
});

test('keeps active accounts active on transient network errors but revokes on 42501', () => {
  const session = { user: { id: mockUserId } };
  expect(isAccountActive(session, 'active', new Error('Network request failed'))).toBe(true);
  expect(isAccountActive(session, 'active', { code: '42501' })).toBe(false);
  expect(isAccountActive(session, 'pending_deletion', null)).toBe(false);
  expect(isAccountActive(null, 'active', null)).toBe(false);
});
