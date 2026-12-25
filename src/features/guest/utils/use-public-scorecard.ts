import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { MatchNotFoundError } from '@/features/match/server/use-live-match-data';
import { buildLiveView } from '@/features/match/utils/build-live-view';
import { useLocale } from '@/i18n';

import { fetchPublicScorecard, type PublicScorecard } from '../server/public-matches';

/** A finished match's scorecard, worked out from its ball log exactly as it is for signed-in people. */
export function usePublicScorecard(matchId: string) {
  const locale = useLocale();
  return useQuery({
    queryKey: ['guest-scorecard', matchId] as const,
    queryFn: async ({ signal }) => {
      const card = await fetchPublicScorecard(matchId, signal);
      if (!card) throw new MatchNotFoundError();
      return card;
    },
    select: useCallback((card: PublicScorecard) => ({
      tournament: card.tournament_name, view: buildLiveView(card.match, card.players, card.events, locale),
    }), [locale]),
    enabled: matchId.length > 0,
    retry: (failures, error) => !(error instanceof MatchNotFoundError) && failures < 2,
  });
}
