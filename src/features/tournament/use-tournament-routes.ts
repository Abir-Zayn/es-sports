import { useRouter } from 'expo-router';

import { SWITCHED } from '@/lib/page-animation';

import type { TournamentSectionId } from './sections';

/** Navigation for one tournament's screens. Switching sections replaces the screen so Back leaves the tournament. */
export function useTournamentRoutes(id: string) {
  const router = useRouter();

  function openSection(section: TournamentSectionId) {
    switch (section) {
      case 'overview':
        return router.replace({ pathname: '/tournament/[id]', params: { id, ...SWITCHED } });
      case 'matches':
        return router.replace({ pathname: '/tournament/[id]/matches', params: { id, ...SWITCHED } });
      case 'table':
        return router.replace({ pathname: '/tournament/[id]/table', params: { id, ...SWITCHED } });
      case 'knockout':
        return router.replace({ pathname: '/tournament/[id]/knockout', params: { id, ...SWITCHED } });
      case 'stats':
        return router.replace({ pathname: '/tournament/[id]/stats', params: { id, ...SWITCHED } });
      case 'teams':
        return router.replace({ pathname: '/tournament/[id]/teams', params: { id, ...SWITCHED } });
    }
  }

  function openHeadToHead() {
    router.push({ pathname: '/tournament/[id]/head-to-head', params: { id } });
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  }

  return { openSection, openHeadToHead, goBack };
}
