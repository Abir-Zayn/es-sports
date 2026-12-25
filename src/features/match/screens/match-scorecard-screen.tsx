import { useLocalSearchParams } from 'expo-router';

import { Text } from '@/components/ui';
import { useTranslation } from '@/i18n';

import { InningsCards } from '../components/innings-cards';
import { MatchLoadState, StaleMatchNote } from '../components/match-load-state';
import { MatchScreenFrame } from '../components/match-screen-frame';
import { useLiveMatchData } from '../server/use-live-match-data';
import { shareMatch } from '../utils/share-match';

/** Full scorecard of the real match: pick an innings to see its batting, fall of wickets, bowling and partnerships. */
export function MatchScorecardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const matchId = id ?? '';
  const { t } = useTranslation();
  const live = useLiveMatchData(matchId);
  const view = live.data;
  return (
    <MatchScreenFrame matchId={matchId} tab="scorecard" title={view?.header.title} subtitle={view?.header.subtitle}
      live={view?.header.status === 'live'} onShare={view ? () => void shareMatch(matchId, view) : undefined}>
      <StaleMatchNote query={live} />
      {!view ? (
        <MatchLoadState query={live} label={t('match.loadingScorecard')} />
      ) : view.innings.length === 0 ? (
        <Text muted accessibilityLiveRegion="polite">{t('match.scorecard.waitFirstBall')}</Text>
      ) : (
        <InningsCards innings={view.innings} />
      )}
    </MatchScreenFrame>
  );
}
