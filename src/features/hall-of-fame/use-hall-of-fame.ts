import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { showSnackbar } from '@/components/ui/snackbar';
import { fetchProfilePhotos } from '@/features/profile/profile-photos';
import { useProfile } from '@/features/profile/profile-provider';
import { useTranslation } from '@/i18n';

import { withVote } from './awards';
import { fetchHall, saveVote } from './hall-repository';
import type { Hall, HallKind, HallPlace } from './types';

const VOTE_KEY = ['hall-of-fame', 'vote'];

/** One award period for one place, with the nominees' photos, and voting that shows at once. */
export function useHallOfFame(kind: HallKind, back: number, place: HallPlace) {
  const client = useQueryClient();
  const { t } = useTranslation();
  const { profile } = useProfile();
  const key = ['hall-of-fame', 'period', kind, back, place, profile.id];
  const hall = useQuery({ queryKey: key, queryFn: () => fetchHall(kind, back, place), staleTime: 30_000 });

  const ids = (hall.data?.players ?? []).map((player) => player.id).sort();
  const photos = useQuery({
    queryKey: ['hall-of-fame', 'photos', ids],
    queryFn: () => fetchProfilePhotos(ids),
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
  });

  const vote = useMutation({
    mutationKey: VOTE_KEY,
    // One at a time, so quick taps on the same player reach the server in order.
    scope: { id: 'hall-vote' },
    mutationFn: (input: { key: unknown[]; startsOn: string; playerId: string; vote: boolean }) =>
      saveVote(kind, input.startsOn, place, input.playerId, input.vote),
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
  const setVote = (playerId: string, on: boolean) => {
    if (hall.data) vote.mutate({ key, startsOn: hall.data.startsOn, playerId, vote: on });
  };
  // A missing photo is not an error: initials are shown.
  return { hall, photos: photos.data ?? {}, profile, setVote };
}
