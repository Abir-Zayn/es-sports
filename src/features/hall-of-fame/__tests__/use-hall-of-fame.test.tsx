import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { fetchHall, saveVote } from '../hall-repository';
import type { Hall, HallPlace } from '../types';
import { useHallOfFame } from '../use-hall-of-fame';

jest.mock('../hall-repository', () => ({ fetchHall: jest.fn(), saveVote: jest.fn() }));
jest.mock('@/features/profile/profile-photos', () => ({ fetchProfilePhotos: jest.fn().mockResolvedValue({}) }));
const mockProfile = { profile: { id: 'me' } };
jest.mock('@/features/profile/profile-provider', () => ({ useProfile: () => mockProfile }));
jest.mock('@/components/ui/snackbar', () => ({ showSnackbar: jest.fn(), hideSnackbar: jest.fn() }));

const hall: Hall = {
  startsOn: '2026-12-01', endsOn: '2026-12-31', voteUntil: '2027-01-07', status: 'voting', teams: [],
  players: [{ id: 'p1', name: 'Jarif', team: 'Alpha XI', points: 90, average: null, runs: 90, wickets: 0, votes: 0, voted: false }],
};
const save = jest.mocked(saveVote);

async function open(place: HallPlace = {}) {
  jest.mocked(fetchHall).mockResolvedValue(hall);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const view = await renderHook((props: HallPlace) => useHallOfFame(props), { initialProps: place, wrapper });
  await waitFor(() => expect(view.result.current.halls.year.data).toBeTruthy());
  return view;
}

beforeEach(() => jest.clearAllMocks());

it('takes a refused vote back even when a vote for another award follows it', async () => {
  const { result } = await open();
  save.mockRejectedValueOnce(new Error('refused')).mockResolvedValueOnce(undefined);
  await act(async () => { result.current.setVote('month', 'p1', true); result.current.setVote('season', 'p1', true); });
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(result.current.halls.month.data?.players[0].voted).toBe(false));
});

it('sends a waiting vote to the place it was given in', async () => {
  const { result, rerender } = await open({ division: 'Dhaka' });
  let finish = () => {};
  save.mockImplementationOnce(() => new Promise<void>((done) => { finish = done; })).mockResolvedValueOnce(undefined);
  await act(async () => { result.current.setVote('month', 'p1', true); result.current.setVote('season', 'p1', true); });
  await rerender({ division: 'Sylhet' });
  await act(async () => finish());
  await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  expect(save).toHaveBeenLastCalledWith('season', '2026-12-01', { division: 'Dhaka' }, 'p1', true);
});
