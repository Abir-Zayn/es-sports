import { useRouter } from 'expo-router';

/** Navigation out of one tournament's screens. Its sections switch in place, so Back always leaves the tournament. */
export function useTournamentRoutes(id: string) {
  const router = useRouter();

  function openHeadToHead() {
    router.push({ pathname: '/tournament/[id]/head-to-head', params: { id } });
  }

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  }

  return { openHeadToHead, goBack };
}
