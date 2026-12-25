import { useLocalSearchParams } from 'expo-router';

import { Text } from '@/components/ui';
import { isUuid } from '@/features/scoring/data/match-repository';
import { TakeoverAction } from '@/features/scoring/handover/components/takeover-action';
import { FriendlySync } from '@/features/team/sync/friendly-sync';
import { useTranslation } from '@/i18n';

import { MatchDetailsList } from '../components/match-details-list';
import { MatchLoadState, StaleMatchNote } from '../components/match-load-state';
import { MatchScreenFrame } from '../components/match-screen-frame';
import { TossBanner } from '../components/toss-banner';
import { SquadsSection } from '../components/squads-section';
import { WatchLiveSection } from '../components/watch-live-section';
import { useLiveMatchData } from '../server/use-live-match-data';
import { shareMatch } from '../utils/share-match';

/** Match info for the real match: the toss, format and timing, where to watch, and both squads with the bench. */
export function MatchInfoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = id ?? '';
  const { t } = useTranslation();
  const live = useLiveMatchData(matchId);
  const view = live.data;
  if (!view) {
    return <MatchScreenFrame matchId={matchId} tab="info">
      <MatchLoadState query={live} label={t('match.loadingInfo')} />
    </MatchScreenFrame>;
  }
  const { info } = view;
  return (
    <MatchScreenFrame matchId={matchId} tab="info" title={view.header.title} subtitle={view.header.subtitle}
      live={view.header.status === 'live'} onShare={() => void shareMatch(matchId, view)}>
      <StaleMatchNote query={live} />
      {info.tossNote ? <TossBanner team={info.tossNote.team} decision={info.tossNote.decision} /> : (
        <Text muted>{t('match.toss.notYet')}</Text>
      )}
      {view.source === 'stored' && isUuid(matchId) && view.header.status !== 'forfeited' ? <TakeoverAction matchId={matchId} /> : null}
      <MatchDetailsList details={info.details} />
      {view.source === 'stored' && isUuid(matchId) ? <FriendlySync matchId={matchId} /> : null}
      <WatchLiveSection tournamentId={view.tournamentId} title={view.header.title} />
      <SquadsSection squads={info.squads} />
    </MatchScreenFrame>
  );
}
