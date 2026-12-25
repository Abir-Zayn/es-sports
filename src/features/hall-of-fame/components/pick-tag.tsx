import ChartColumn from 'lucide-react-native/icons/chart-column';
import Heart from 'lucide-react-native/icons/heart';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, spacing, typography, useTheme } from '@/theme';

import type { HallPick } from '../types';
import { BOARD } from './board-colors';

/** The one look of each pick everywhere: the figures' choice is a blue chart, the fans' an orange heart. */
export const PICKS = {
  system: { icon: ChartColumn, color: BOARD.electric, name: 'hallOfFame.systemPick', why: 'hallOfFame.howMostPoints' },
  voted: { icon: Heart, color: BOARD.ember, name: 'hallOfFame.fanPick', why: 'hallOfFame.howMostVotes' },
} as const;

/** A pick's colours on the page, where the board's own are too light to read. */
export function usePickTint(): Record<HallPick, { ink: string; wash: string }> {
  const { colors, scheme } = useTheme();
  return {
    system: { ink: scheme === 'dark' ? BOARD.electric : BOARD.electricInk, wash: BOARD.electricWash },
    voted: { ink: colors.link, wash: colors.primarySoft },
  };
}

type Props = { pick: HallPick; /** Instead of the pick's name, e.g. "Most voted so far". */ label?: string; /** Solid, for the board. */ solid?: boolean };

/** Says who chose a player: the figures or the fans. */
export function PickTag({ pick, label, solid = false }: Props) {
  const { t } = useTranslation();
  const tint = usePickTint()[pick];
  const { icon: Icon, color, name } = PICKS[pick];
  const ink = solid ? BOARD.bottom : tint.ink;
  return (
    <View style={[styles.tag, solid && styles.solid, { backgroundColor: solid ? color : tint.wash }]}>
      <Icon size={dp(solid ? 14 : 12)} color={ink} strokeWidth={2.25} fill={pick === 'voted' ? ink : 'none'} />
      <Text style={[solid ? styles.solidText : styles.text, { color: ink }]} numberOfLines={1}>{label ?? t(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { minHeight: dp(20), flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.pill },
  solid: { minHeight: dp(26), paddingHorizontal: dp(10) },
  text: typography.labelSm,
  solidText: { ...typography.labelMd, fontWeight: '500' },
});
