import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  createPlayerInvite,
  fetchPendingTournamentInvites,
  pendingTournamentInvitesKey,
  revokePlayerInvite,
  type CreatedPlayerInvite,
} from '@/features/invitations';

import type { GuestPlayerInput } from '../../roster/types';
import { rosterKey } from '../../roster/use-roster';
import { addServerSquadPlayers, saveServerSquad, serverSquadKey } from './squad-server';

type Options = {
  tournamentId: string;
  teamId: string;
  editable: boolean;
  onSaved: () => void;
  onAddedPlayers: (profileIds: string[]) => void;
  onInvited: (created: CreatedPlayerInvite) => void;
};

/** Queries and mutations for a published tournament squad (save, add app users, quick-add invite, revoke). */
export function useServerSquadActions({ tournamentId, teamId, editable, onSaved, onAddedPlayers, onInvited }: Options) {
  const queryClient = useQueryClient();
  const invitesKey = pendingTournamentInvitesKey(tournamentId, teamId);

  const pendingInvites = useQuery({
    queryKey: invitesKey,
    queryFn: () => fetchPendingTournamentInvites(tournamentId, teamId),
    enabled: editable,
  });

  const refreshSquad = async () => {
    await queryClient.invalidateQueries({ queryKey: serverSquadKey(tournamentId, teamId) });
    void queryClient.invalidateQueries({ queryKey: rosterKey(tournamentId) });
  };

  const save = useMutation({
    mutationFn: (selected: string[]) => saveServerSquad(tournamentId, teamId, selected),
    onSuccess: async () => {
      await refreshSquad();
      onSaved();
    },
  });

  const add = useMutation({
    mutationFn: (profileIds: string[]) => addServerSquadPlayers(tournamentId, teamId, profileIds),
    onSuccess: async (_, profileIds) => {
      onAddedPlayers(profileIds);
      await refreshSquad();
    },
    onError: refreshSquad,
  });

  const quickInvite = useMutation({
    mutationFn: (input: GuestPlayerInput) =>
      createPlayerInvite({
        scope: 'tournament_squad',
        tournamentId,
        teamId,
        guestName: input.name,
        guestRole: input.role,
        guestPhone: input.phone,
      }),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: invitesKey });
      onInvited(created);
    },
  });

  const revoke = useMutation({
    mutationFn: (id: string) => revokePlayerInvite(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: invitesKey }),
  });

  return { pendingInvites, save, add, quickInvite, revoke };
}
