import { Pressable, StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, spacing, typography } from '@/theme';

import { fanPick, voteShare } from '../awards';
import type { Hall, HallPick, HallPlayer } from '../types';
import { BOARD } from './board-colors';
import { PICKS, PickTag } from './pick-tag';
import { RING_INSET, SeamRing } from './seam-ring';

const RING = dp(92);

type Props = { hall: Hall; pick: HallPick; photos: Record<string, string>; onOpen: (player: HallPlayer) => void };

/** The player the figures chose, or the one the fans did, with the number that won it. The words keep the board's left edge; the portrait is on the right. */
export function BoardWinner({ hall, pick, photos, onOpen }: Props) {
  const { t } = useTranslation();
  const voted = pick === 'voted';
  const player = voted ? fanPick(hall.players) : hall.players[0];
  const label = t(voted ? (hall.status === 'voting' ? 'hallOfFame.fanLeading' : 'hallOfFame.fanPick')
    : hall.status === 'running' ? 'hallOfFame.leading' : 'hallOfFame.systemPick');
  if (!player) {
    return (
      <View style={[styles.words, styles.none]}>
        <PickTag pick={pick} solid />
        <Text style={styles.name}>{t('hallOfFame.noVotes')}</Text>
      </View>
    );
  }
  const figure = voted ? t('hallOfFame.share', { percent: voteShare(player, hall.players) }) : `${Math.round(player.points)} ${t('hallOfFame.points')}`;
  const { color } = PICKS[pick];
  return (
    <Pressable accessibilityRole="button" accessibilityHint={t('hallOfFame.openHint')} onPress={() => onOpen(player)}
      accessibilityLabel={[label, player.name, player.team, figure].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <View style={styles.words}>
        <PickTag pick={pick} label={label} solid />
        <Text style={styles.name} numberOfLines={2}>{player.name}</Text>
        <View style={styles.facts}>
          <Text style={[styles.figure, { color }]}>{figure}</Text>
          {player.team ? <Text style={styles.team} numberOfLines={1}>{player.team}</Text> : null}
        </View>
      </View>
      <SeamRing size={RING} color={color}>
        <InitialsAvatar label={initialsOf(player.name)} imageUri={photos[player.id]} size={RING * RING_INSET} />
      </SeamRing>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  pressed: { transform: [{ scale: 0.95 }] },
  words: { flex: 1, minWidth: 0, alignItems: 'flex-start', gap: spacing.xs },
  name: { ...typography.headlineLg, color: BOARD.ink, marginTop: spacing.xs },
  facts: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  team: { ...typography.bodyMd, color: BOARD.inkMuted, flexShrink: 1 },
  figure: { ...typography.bodyMd, fontWeight: '500', fontVariant: ['tabular-nums'] },
  none: { flex: 0, minHeight: RING },
});
