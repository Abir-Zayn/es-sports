import Heart from 'lucide-react-native/icons/heart';
import { Pressable, StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { HallPlayer } from '../types';
import { VoteBar } from './vote-bar';

type Props = {
  player: HallPlayer; photo?: string;
  /** Share of all votes, 0 to 100. Without it the row shows MVP points: the vote has not started. */
  share?: number;
  /** Has the most votes. */
  lead?: boolean;
  /** The viewer is this nominee, and nobody can vote for themselves. */
  own?: boolean;
  /** Given while voting is open. */
  onVote?: (vote: boolean) => void;
  onOpen: () => void;
};

/** One nominee: who they are and their figures, then their points, or their share of the votes and a button to vote. */
export function NomineeRow({ player, photo, share, lead = false, own = false, onVote, onOpen }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const figures = `${player.runs} ${t('hallOfFame.runs')} · ${player.wickets} ${t('hallOfFame.wickets')}`;
  const points = `${Math.round(player.points)} ${t('hallOfFame.points')}`;
  const shareText = share == null ? null : t('hallOfFame.share', { percent: share });
  const { voted } = player;
  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityHint={t('hallOfFame.openHint')} onPress={onOpen}
          accessibilityLabel={[player.name, own ? t('hallOfFame.you') : null, player.team, figures, points, shareText].filter(Boolean).join(', ')}
          style={({ pressed }) => [styles.who, pressed && styles.pressed]}>
          <InitialsAvatar label={initialsOf(player.name)} imageUri={photo} size={dp(48)} />
          <View style={styles.names}>
            <Text style={styles.name} numberOfLines={2}>{player.name}</Text>
            <Text muted style={styles.small} numberOfLines={1}>{figures}</Text>
          </View>
        </Pressable>
        {own ? <Text muted style={styles.own}>{t('hallOfFame.you')}</Text> : onVote ? (
          <Pressable accessibilityRole="button" accessibilityState={{ selected: voted }} hitSlop={dp(4)} onPress={() => onVote(!voted)}
            accessibilityLabel={t(voted ? 'hallOfFame.unvoteA11y' : 'hallOfFame.voteA11y', { name: player.name })}
            style={({ pressed }) => [styles.vote, voted && styles.voted, pressed && styles.pressed]}>
            <Heart size={sizes.iconSmall} color={voted ? colors.link : colors.text} fill={voted ? colors.link : 'none'} />
            <Text style={[styles.voteText, voted && styles.votedText]}>{t(voted ? 'hallOfFame.voted' : 'hallOfFame.vote')}</Text>
          </Pressable>
        ) : share == null ? <Text style={styles.points}>{points}</Text> : null}
      </View>
      {share == null ? null : (
        <View style={styles.votes} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <VoteBar share={share} lead={lead} />
          <Text style={styles.share}>{`${share}%`}</Text>
        </View>
      )}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    row: { gap: spacing.sm, paddingVertical: spacing.md },
    top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    who: { flex: 1, minWidth: 0, minHeight: dp(48), flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    pressed: { transform: [{ scale: 0.95 }] },
    names: { flex: 1, minWidth: 0, gap: dp(2) },
    name: { ...typography.bodyMd, fontWeight: '500' },
    small: { ...typography.bodySm, fontVariant: ['tabular-nums'] },
    own: { ...typography.labelMd, paddingHorizontal: spacing.md },
    points: { ...typography.labelMd, fontVariant: ['tabular-nums'] },
    vote: {
      minWidth: dp(88), minHeight: dp(40), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
      paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised,
    },
    voted: { backgroundColor: colors.primarySoft },
    voteText: typography.labelMd,
    votedText: { color: colors.link },
    // Lined up with the name, past the photo.
    votes: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: dp(48) + spacing.md },
    share: { ...typography.labelMd, minWidth: dp(40), textAlign: 'right', fontVariant: ['tabular-nums'] },
  });
