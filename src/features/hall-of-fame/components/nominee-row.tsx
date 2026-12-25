import { Pressable, StyleSheet, View } from 'react-native';

import { Button, InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, radius, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import type { HallPlayer } from '../types';

type Props = {
  player: HallPlayer; photo?: string;
  /** Share of all votes, 0 to 100; left out while there is no vote to show. */
  share?: number;
  /** The viewer is this nominee, and nobody can vote for themselves. */
  own?: boolean;
  /** Given while voting is open. */
  onVote?: (vote: boolean) => void;
  onOpen: () => void;
};

/** One nominee: who they are and their figures, their share of the votes, and a button to vote or take the vote back. */
export function NomineeRow({ player, photo, share, own = false, onVote, onOpen }: Props) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const figures = [
    `${player.points.toFixed(1)} ${t('hallOfFame.points')}`, `${player.runs} ${t('hallOfFame.runs')}`, `${player.wickets} ${t('hallOfFame.wickets')}`,
  ].join(' · ');
  const shareText = share == null ? null : t('hallOfFame.share', { percent: share });
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityHint={t('hallOfFame.openHint')} onPress={onOpen}
          accessibilityLabel={[player.name, own ? t('hallOfFame.you') : null, player.team, figures, shareText].filter(Boolean).join(', ')}
          style={({ pressed }) => [styles.who, pressed && styles.pressed]}>
          <InitialsAvatar label={initialsOf(player.name)} tone="neutral" imageUri={photo} size={dp(44)} />
          <View style={styles.names}>
            <Text style={styles.name} numberOfLines={1}>{player.name}</Text>
            <Text muted style={styles.small} numberOfLines={2}>{figures}</Text>
          </View>
        </Pressable>
        {own ? <Text muted style={styles.small}>{t('hallOfFame.you')}</Text> : onVote ? (
          <Button size="compact" variant={player.voted ? 'secondary' : 'primary'} hitSlop={dp(4)}
            label={t(player.voted ? 'hallOfFame.voted' : 'hallOfFame.vote')}
            accessibilityLabel={t(player.voted ? 'hallOfFame.unvoteA11y' : 'hallOfFame.voteA11y', { name: player.name })}
            onPress={() => onVote(!player.voted)} />
        ) : null}
      </View>
      {shareText ? (
        <View style={styles.votes}>
          <View style={styles.track}><View style={[styles.fill, { width: `${share ?? 0}%` }]} /></View>
          <Text style={styles.small}>{shareText}</Text>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    card: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    who: { flex: 1, minWidth: 0, minHeight: dp(48), flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    pressed: { opacity: 0.6 },
    names: { flex: 1, minWidth: 0, gap: dp(2) },
    name: typography.labelMd,
    small: { ...typography.bodySm, fontVariant: ['tabular-nums'] },
    votes: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    track: { flex: 1, height: dp(6), borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.surfaceRaised },
    fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primary },
  });
