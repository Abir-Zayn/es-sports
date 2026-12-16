import { LiveStreamBanner, useTournamentStream } from '@/features/streaming';

/**
 * The parent tournament's live stream, played in the app with a way out to YouTube or Facebook. Nothing for a
 * friendly (no tournament) or while the tournament is not live, so there are no dead buttons.
 */
export function WatchLiveSection({ tournamentId, title }: { tournamentId: string | null; title: string }) {
  const stream = useTournamentStream(tournamentId);
  if (!tournamentId) return null;
  return <LiveStreamBanner stream={stream.data} title={title} />;
}
