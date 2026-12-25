import ChartColumn from 'lucide-react-native/icons/chart-column';
import Heart from 'lucide-react-native/icons/heart';
import { Pressable, StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, radius, spacing, typography } from '@/theme';

import { fanPick, voteShare } from '../awards';
import type { Hall, HallPick, HallPlayer } from '../types';
import { BOARD } from './board-colors';
import { RING_INSET, SeamRing } from './seam-ring';

type Props = { hall: Hall; pick: HallPick; photos: Record<string, string>; onOpen: (player: HallPlayer) => void };

/** The player the figures chose, or the one the fans did, with the number that won it. */
export function BoardWinner({ hall, pick, photos, onOpen }: Props) {
  const { t } = useTranslation();
  const voted = pick === 'voted';
  const player = voted ? fanPick(hall.players) : hall.players[0];
  if (!player) return null;
  const label = t(voted ? (hall.status === 'voting' ? 'hallOfFame.fanLeading' : 'hallOfFame.fanPick')
    : hall.status === 'running' ? 'hallOfFame.leading' : 'hallOfFame.systemPick');
  const figure = voted ? t('hallOfFame.share', { percent: voteShare(player, hall.players) }) : `${Math.round(player.points)} ${t('hallOfFame.points')}`;
  const color = voted ? BOARD.ember : BOARD.electric;
  const Icon = voted ? Heart : ChartColumn;
  return (
    <Pressable accessibilityRole="button" accessibilityHint={t('hallOfFame.openHint')} onPress={() => onOpen(player)}
      accessibilityLabel={[label, player.name, player.team, figure].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <SeamRing size={dp(100)} color={color}>
        <InitialsAvatar label={initialsOf(player.name)} imageUri={photos[player.id]} size={dp(100) * RING_INSET} />
      </SeamRing>
      <View style={styles.words}>
        <Text style={[styles.label, { color }]}>{label}</Text>
        <Text style={styles.name} numberOfLines={2}>{player.name}</Text>
        {player.team ? <Text style={styles.team} numberOfLines={1}>{player.team}</Text> : null}
        <View style={[styles.plate, { backgroundColor: color }]}>
          <Icon size={dp(14)} color={BOARD.bottom} strokeWidth={2.25} />
          <Text style={styles.plateText} numberOfLines={1}>{figure}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  pressed: { transform: [{ scale: 0.95 }] },
  words: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: dp(2) },
  label: typography.labelMd,
  name: { ...typography.headlineLg, color: BOARD.ink },
  team: { ...typography.bodySm, color: BOARD.inkMuted },
  plate: {
    minHeight: dp(26), flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs, paddingHorizontal: dp(10),
    borderRadius: radius.pill,
  },
  plateText: { ...typography.labelMd, color: BOARD.bottom, fontVariant: ['tabular-nums'] },
});
