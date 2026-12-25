import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { showSnackbar } from '@/components/ui/snackbar';
import { fetchProfilePhotos } from '@/features/profile/profile-photos';
import { useProfile } from '@/features/profile/profile-provider';
import { useTranslation } from '@/i18n';

import { withVote } from './awards';
import { fetchHall, saveVote } from './hall-repository';
import type { Hall, HallKind, HallPlace } from './types';

const VOTE_KEY = ['hall-of-fame', 'vote'];

const LAST = 1;
const RUNNING = 0;
const hasWinners = (hall: Hall) => hall.players.length + hall.teams.length > 0;

/**
 * One award period for one place. Without a `chosen` period it is the last finished one, or the running one when that
 * had no winners.
 */
function useHallPeriod(kind: HallKind, chosen: number | null, place: HallPlace) {
  const { profile } = useProfile();
  const period = (back: number) => ({
    queryKey: ['hall-of-fame', 'period', kind, back, place, profile.id], queryFn: () => fetchHall(kind, back, place), staleTime: 30_000,
  });
  const last = useQuery({ ...period(LAST), enabled: chosen === null });
  const back = chosen ?? (last.data && !hasWinners(last.data) ? RUNNING : LAST);
  const { data, error, isError, refetch } = useQuery(period(back));
  // Old figures are not shown under an error.
  return { data: isError ? undefined : data, error, refetch, back, key: period(back).queryKey };
}

export type HallPeriod = ReturnType<typeof useHallPeriod>;

/** The month, season and year awards of one place, with the nominees' photos, and voting that shows at once. */
export function useHallOfFame(chosen: Record<HallKind, number | null>, place: HallPlace) {
  const client = useQueryClient();
  const { t } = useTranslation();
  const { profile } = useProfile();
  const halls: Record<HallKind, HallPeriod> = {
    month: useHallPeriod('month', chosen.month, place),
    season: useHallPeriod('season', chosen.season, place),
    year: useHallPeriod('year', chosen.year, place),
  };

  const ids = [...new Set(Object.values(halls).flatMap(({ data }) => (data?.players ?? []).map((player) => player.id)))].sort();
  const photos = useQuery({
    queryKey: ['hall-of-fame', 'photos', ids],
    queryFn: () => fetchProfilePhotos(ids),
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    // The three awards load one after another; the photos already here stay up meanwhile.
    placeholderData: keepPreviousData,
  });

  const vote = useMutation({
    mutationKey: VOTE_KEY,
    // One at a time, so quick taps on the same player reach the server in order.
    scope: { id: 'hall-vote' },
    mutationFn: (input: { kind: HallKind; key: unknown[]; startsOn: string; playerId: string; vote: boolean }) =>
      saveVote(input.kind, input.startsOn, place, input.playerId, input.vote),
    onMutate: async (input) => {
      await client.cancelQueries({ queryKey: input.key });
      client.setQueryData<Hall>(input.key, (current) => current && withVote(current, input.playerId, input.vote));
    },
    onError: () => showSnackbar(t('hallOfFame.voteFailed')),
    // Only the last of several votes reads the real counts again; an earlier read would undo the ones still on their way.
    onSettled: (_data, _error, input) => {
      if (client.isMutating({ mutationKey: VOTE_KEY }) === 1) void client.invalidateQueries({ queryKey: input.key });
    },
  });
  const setVote = (kind: HallKind, playerId: string, on: boolean) => {
    const { data, key } = halls[kind];
    if (data) vote.mutate({ kind, key, startsOn: data.startsOn, playerId, vote: on });
  };
  // A missing photo is not an error: initials are shown.
  return { halls, photos: photos.data ?? {}, profile, setVote };
}
