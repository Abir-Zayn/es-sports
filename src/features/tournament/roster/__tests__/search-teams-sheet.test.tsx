import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { fetchTeamDirectory } from '@/features/team/data/team-lifecycle';
import { fetchBusyReasons } from '@/features/team/data/team-sync';
import { ThemeProvider } from '@/theme';

import { SearchTeamsSheet } from '../components/search-teams-sheet';
import { requestTeam } from '../roster-source';
import type { Roster } from '../types';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/team/data/team-lifecycle', () => ({ fetchTeamDirectory: jest.fn(), teamDirectoryKey: (s: string) => ['team-directory', s] }));
jest.mock('@/features/team/data/team-sync', () => ({ fetchBusyReasons: jest.fn() }));
jest.mock('../roster-source', () => ({ requestTeam: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));

const T = 'f5c00000-0000-4000-8000-000000000001';
const directory = jest.mocked(fetchTeamDirectory);
const busy = jest.mocked(fetchBusyReasons);
const request = jest.mocked(requestTeam);
const team = (id: string, name: string, members = 6) =>
  ({ id, name, shortName: name.slice(0, 3).toUpperCase(), tone: 'blue', logoUrl: null, members }) as unknown as Awaited<ReturnType<typeof fetchTeamDirectory>>[number];

async function show(takenIds: string[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } });
  await render(<ThemeProvider><QueryClientProvider client={client}>
    <SearchTeamsSheet visible tournamentId={T} userId="me" takenIds={takenIds} onClose={jest.fn()} />
  </QueryClientProvider></ThemeProvider>);
}

describe('search teams sheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    directory.mockResolvedValue([team('a', 'Alpha'), team('d', 'Delta'), team('z', 'Zoned XI')]);
    busy.mockResolvedValue({});
  });

  it('lists registered teams not already in the tournament, and narrows by the search text', async () => {
    await show(['a']);
    expect(await screen.findByRole('button', { name: 'Add Delta' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Alpha' })).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search teams'), 'del');
    await waitFor(() => expect(directory).toHaveBeenLastCalledWith('del'));
  });

  it('sends a request to a team with an owner and shows it as waiting', async () => {
    request.mockResolvedValue({ roster: {} as Roster, outcome: 'requested' });
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add Delta' }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(T, 'me', 'd'));
    expect(await screen.findByRole('button', { name: 'Request sent to Delta' })).toBeDisabled();
    expect(screen.getByText('Request sent. Waiting for the team owner.')).toBeTruthy();
  });

  it('adds a team with no owner straight away, with no request', async () => {
    request.mockResolvedValue({ roster: {} as Roster, outcome: 'added' });
    await show();
    await fireEvent.press(await screen.findByRole('button', { name: 'Add Zoned XI' }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(T, 'me', 'z'));
    expect(screen.queryByText('Request sent. Waiting for the team owner.')).toBeNull();
  });

  it('will not add a team that is busy elsewhere, and says why', async () => {
    busy.mockResolvedValue({ d: 'This team is in a friendly match that has not finished.' });
    await show();
    expect(await screen.findByRole('button', { name: 'Delta cannot be added: This team is in a friendly match that has not finished.' })).toBeDisabled();
  });
});
