import ArrowUpDown from 'lucide-react-native/icons/arrow-up-down';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { BatIcon, CricketBallIcon } from '@/components/navigation/create-icons';
import { AppIconTile, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { otherTeam, playerName } from '@/features/scoring/setup-defaults';
import type { MatchSetup, TeamCode } from '../types';
import { ScorerSheet } from './scorer-sheet';
import { ScorerChoice, ScorerRoleLabel } from './scorer-ui';
import { SetupGroup, SetupRow } from './setup/setup-parts';

export function normalizeOpeners(setup: MatchSetup, batting: TeamCode): MatchSetup {
  const batters = setup.playingXi[batting];
  const bowlers = setup.playingXi[otherTeam(batting)];
  const strikerId = batters.includes(setup.strikerId) ? setup.strikerId : batters[0];
  const nonStrikerId = batters.includes(setup.nonStrikerId) && setup.nonStrikerId !== strikerId
    ? setup.nonStrikerId : batters.find((id) => id !== strikerId)!;
  return { ...setup, strikerId, nonStrikerId, bowlerId: bowlers.includes(setup.bowlerId) ? setup.bowlerId : bowlers.at(-1)! };
}

type Field = 'strikerId' | 'nonStrikerId' | 'bowlerId';
type Props = {
  setup: MatchSetup; batting: TeamCode; onChange: (setup: MatchSetup) => void;
  /** Marks the side that won the toss, when the toss was settled before this screen. */
  tossWinner?: TeamCode;
};

/** The openers under the batting side and the opening bowler under the bowling side, so the cards say who bats. */
export function OpeningPlayers({ setup, batting, onChange, tossWinner }: Props) {
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  const [field, setField] = useState<Field | null>(null);
  const labels: Record<Field, string> = {
    strikerId: t('scoring.openers.striker'),
    nonStrikerId: t('scoring.openers.nonStriker'),
    bowlerId: t('scoring.openers.bowler'),
  };
  const icons = { strikerId: BatIcon, nonStrikerId: BatIcon, bowlerId: CricketBallIcon };
  const bowling = otherTeam(batting);
  const team = field === 'bowlerId' ? bowling : batting;
  const excluded = field === 'strikerId' ? setup.nonStrikerId : field === 'nonStrikerId' ? setup.strikerId : '';
  const row = (key: Field, last = false) => <SetupRow key={key} icon={icons[key]} label={labels[key]} value={playerName(setup, setup[key])}
    accessibilityLabel={t('scoring.openers.chooseA11y', { role: labels[key], name: playerName(setup, setup[key]) })}
    onPress={() => setField(key)} last={last} />;
  // Same tile as the back button, so it reads as a control rather than a label.
  const swap = <AppIconTile icon={ArrowUpDown} accessibilityLabel={t('scoring.openers.swapEnds')}
    onPress={() => onChange({ ...setup, strikerId: setup.nonStrikerId, nonStrikerId: setup.strikerId })} />;
  return <View style={s.stack}>
    <SideCard name={setup.teams[batting].team.name} role={t('scoring.openers.batting')} wonToss={tossWinner === batting} action={swap}>
      {row('strikerId')}{row('nonStrikerId', true)}
    </SideCard>
    <SideCard name={setup.teams[bowling].team.name} role={t('scoring.openers.bowling')} wonToss={tossWinner === bowling}>
      {row('bowlerId', true)}
    </SideCard>
    <ScorerSheet visible={field !== null} title={t('scoring.openers.sheetTitle', { role: field ? labels[field].toLowerCase() : t('scoring.openers.fallbackPlayer') })} onClose={() => setField(null)}>
      {setup.teams[team].players.filter((p) => setup.playingXi[team].includes(p.id) && p.id !== excluded).map((p) =>
        <ScorerChoice key={p.id} label={p.name} detail={ScorerRoleLabel(p.role, t)} selected={!!field && setup[field] === p.id}
          onPress={() => { if (field) onChange({ ...setup, [field]: p.id }); setField(null); }} />)}
    </ScorerSheet>
  </View>;
}

/** A side's card: a quiet role line over the team name, then that side's players. */
function SideCard({ name, role, wonToss, action, children }: { name: string; role: string; wonToss: boolean; action?: ReactNode; children: ReactNode }) {
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  const eyebrow = wonToss ? `${role} · ${t('scoring.openers.wonToss')}` : role;
  return <SetupGroup>
    <View style={s.head}>
      <View style={s.titles}>
        <Text style={s.eyebrow}>{eyebrow}</Text>
        <Text accessibilityRole="header" style={s.name} numberOfLines={1}>{name}</Text>
      </View>
      {action}
    </View>
    {children}
  </SetupGroup>;
}

const styles = (c: Palette) => StyleSheet.create({
  stack: { gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  titles: { flex: 1, minWidth: 0, gap: spacing.xs },
  eyebrow: { ...typography.labelUppercase, color: c.textMuted },
  name: { ...typography.headlineMd, color: c.text },
});
