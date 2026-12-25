import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react-native';

import { takePendingLink } from '@/lib/incoming-link';
import { ThemeProvider } from '@/theme';

import { ResumeLink } from '../components/resume-link';
import { OpenLinkScreen } from '../screens/open-link-screen';

const ID = 'a1b2c3d4-0000-4000-8000-000000000001';
let mockTo: string;
let mockPath = '/open';
let mockAuth: { session: { user: { id: string } } | null; isLoading: boolean };
let mockStatus: string;
let mockCard: { data?: object; isError: boolean };
const mockRedirect = jest.fn();
const mockPush = jest.fn();
const mockRouter = { push: mockPush };

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: unknown }) => { mockRedirect(href); return null; },
  useLocalSearchParams: () => ({ to: mockTo }),
  usePathname: () => mockPath,
  useRouter: () => mockRouter,
}));
jest.mock('@/features/auth', () => ({ useAuth: () => mockAuth }));
jest.mock('@/features/account', () => ({
  accountState: (id?: string) => ({ queryKey: ['account', id], queryFn: async () => ({ status: mockStatus }), enabled: Boolean(id) }),
  isAccountActive: (_session: unknown, status?: string) => status === 'active',
}));
jest.mock('../utils/use-public-scorecard', () => ({ usePublicScorecard: () => mockCard }));

async function show(to: string) {
  mockTo = to;
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  await render(<ThemeProvider><QueryClientProvider client={client}><OpenLinkScreen /></QueryClientProvider></ThemeProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  takePendingLink();
  mockPath = '/open';
  mockAuth = { session: null, isLoading: false };
  mockStatus = 'active';
  mockCard = { isError: false };
});

it('waits for the saved session instead of leaving for Home', async () => {
  mockAuth = { session: null, isLoading: true };
  await show(`/match/${ID}`);
  expect(screen.getByLabelText('Loading match')).toBeTruthy();
  expect(mockRedirect).not.toHaveBeenCalled();
  expect(takePendingLink()).toBeNull();
});

it('opens the match for someone signed in', async () => {
  mockAuth = { session: { user: { id: 'u1' } }, isLoading: false };
  await show(`/match/${ID}`);
  await waitFor(() => expect(mockRedirect).toHaveBeenLastCalledWith(`/match/${ID}`));
});

it('leaves an account that is not active to the start screen', async () => {
  mockAuth = { session: { user: { id: 'u1' } }, isLoading: false };
  mockStatus = 'pending_deletion';
  await show(`/match/${ID}`);
  await waitFor(() => expect(mockRedirect).toHaveBeenLastCalledWith('/'));
});

it('shows a finished match without an account', async () => {
  mockCard = { data: {}, isError: false };
  await show(`/match/${ID}`);
  await waitFor(() => expect(mockRedirect).toHaveBeenLastCalledWith({ pathname: '/watch/[id]', params: { id: ID } }));
});

it('shows the live list for a match still on, and continues to it after login', async () => {
  mockCard = { isError: true };
  await show(`/match/${ID}`);
  await waitFor(() => expect(mockRedirect).toHaveBeenLastCalledWith('/watch'));
  const resumed = await render(<ResumeLink />);
  expect(mockPush).not.toHaveBeenCalled();
  mockPath = '/home';
  await resumed.rerender(<ResumeLink />);
  expect(mockPush).toHaveBeenCalledTimes(1);
  expect(mockPush).toHaveBeenCalledWith(`/match/${ID}`);
});

it('asks for a login before a scorer link, and refuses any other screen', async () => {
  await show(`/scorer/${ID}`);
  await waitFor(() => expect(mockRedirect).toHaveBeenLastCalledWith('/login'));
  await show('/manage-account');
  await waitFor(() => expect(mockRedirect).toHaveBeenLastCalledWith('/'));
});
