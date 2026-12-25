import { useState } from 'react';

import { ChoiceTabs, type ChoiceTab } from '@/components/match/choice-tabs';
import { InitialsAvatar } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp } from '@/theme';

import type { Innings } from '../types';
import { BattingCard } from './batting-card';
import { BowlingCard } from './bowling-card';
import { FallOfWicketsSection } from './fall-of-wickets-section';
import { PartnershipsSection } from './partnerships-section';

/** Pick an innings to see its batting, fall of wickets, bowling and partnerships. Needs at least one innings. */
export function InningsCards({ innings }: { innings: Innings[] }) {
  // Opens on the latest innings, which is the one in progress during a match.
  const { t } = useTranslation();
  const [selected, setSelected] = useState(innings[innings.length - 1].id);
  const current = innings.find((inn) => inn.id === selected) ?? innings[innings.length - 1];
  const tabs: ChoiceTab<string>[] = innings.map((inn) => ({
    id: inn.id,
    title: inn.score,
    subtitle: inn.summary,
    leading: <InitialsAvatar label={inn.team.short} tone={inn.team.tone} imageUri={inn.team.avatarUri} size={dp(34)} />,
  }));
  return (
    <>
      <ChoiceTabs tabs={tabs} selected={current.id} onSelect={setSelected} accessibilityLabel={t('match.scorecard.inningsA11y')} />
      <BattingCard innings={current} />
      <FallOfWicketsSection wickets={current.fallOfWickets} />
      {current.bowlers.length > 0 ? <BowlingCard bowlers={current.bowlers} /> : null}
      {current.partnerships.length > 0 ? <PartnershipsSection partnerships={current.partnerships} /> : null}
    </>
  );
}
