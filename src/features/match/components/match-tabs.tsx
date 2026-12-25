import { UnderlineTabs } from '@/components/ui';
import { useTranslation } from '@/i18n';

import type { MatchTabId } from '../types';
import { matchTabs, useMatchRoutes } from '../utils/use-match-routes';

type Props = { matchId: string; selected: MatchTabId };

const TAB_KEY: Record<MatchTabId, 'match.tabs.live' | 'match.tabs.scorecard' | 'match.tabs.overs' | 'match.tabs.wagon' | 'match.tabs.info'> = {
  live: 'match.tabs.live',
  scorecard: 'match.tabs.scorecard',
  overs: 'match.tabs.overs',
  wagon: 'match.tabs.wagon',
  info: 'match.tabs.info',
};

/** Live, Scorecard, Overs, Wagon and Info as underline tabs under the match header. */
export function MatchTabs({ matchId, selected }: Props) {
  const { openTab } = useMatchRoutes(matchId);
  const { t } = useTranslation();
  const tabs = matchTabs.map((tab) => ({ ...tab, label: t(TAB_KEY[tab.id]) }));
  return <UnderlineTabs tabs={tabs} selected={selected} onSelect={(tab) => tab !== selected && openTab(tab)} />;
}
