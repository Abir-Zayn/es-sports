import { useRef, useState } from 'react';

import { showSnackbar } from '@/components/ui';
import { createPlayerInvite, playerInviteErrorText, type InviteSharePayload } from '@/features/invitations';
import { t } from '@/i18n';

import type { FriendlyMatchSetup, FriendlyPlayer, FriendlySide } from '../types';
import { teamLabel } from '../utils/toss';

/**
 * Generates and caches one-time player invite codes for guest players in Friendly and Test match setup.
 * Adding a guest never blocks match setup if offline; tapping Invite on any guest opens the same share sheet.
 */
export function useFriendlyGuestInvite(inviterName: string) {
  const [activeInvite, setActiveInvite] = useState<InviteSharePayload | null>(null);
  const [invitingId, setInvitingId] = useState<string | null>(null);
  const cache = useRef<Map<string, InviteSharePayload>>(new Map());

  async function openInvite(matchId: string, setup: FriendlyMatchSetup, side: FriendlySide, player: FriendlyPlayer) {
    const cached = cache.current.get(player.id);
    if (cached) {
      setActiveInvite(cached);
      return;
    }
    setInvitingId(player.id);
    const isTest = setup.matchType === 'test';
    const contextName =
      setup.location.venue.trim() ||
      setup.location.city.trim() ||
      t(isTest ? 'playerInvites.testContext' : 'playerInvites.friendlyContext');
    try {
      const created = await createPlayerInvite({
        scope: isTest ? 'test_match' : 'friendly_match',
        matchId,
        matchPlayerKey: player.id,
        matchSide: side === 'teamA' ? 'a' : 'b',
        guestName: player.name,
        guestRole: player.role,
        guestPhone: player.phone ?? undefined,
        teamName: teamLabel(setup, side),
        contextName,
      });
      const payload: InviteSharePayload = {
        code: created.code,
        inviterName,
        guestName: created.guestName,
        teamName: created.teamName,
        contextName: created.contextName,
      };
      cache.current.set(player.id, payload);
      setActiveInvite(payload);
    } catch (error) {
      showSnackbar(playerInviteErrorText(error));
    } finally {
      setInvitingId(null);
    }
  }

  function resetInvites() {
    cache.current.clear();
    setActiveInvite(null);
  }

  return {
    activeInvite,
    invitingId,
    openInvite,
    closeInvite: () => setActiveInvite(null),
    resetInvites,
  };
}
