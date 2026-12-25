import { Pressable, StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, spacing, typography } from '@/theme';

import type { HallPlayer } from '../types';
import { VoteBar } from './vote-bar';
import { VoteHeart } from './vote-heart';

type Props = {
  player: HallPlayer; photo?: string;
  /** Position in the list, from 1. */
  place: number;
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

/** One nominee: who they are and their figures, then their points, or their share of the votes and a heart to vote with. */
export function NomineeRow({ player, photo, place, share, lead = false, own = false, onVote, onOpen }: Props) {
  const { t } = useTranslation();
  const figures = `${player.runs} ${t('hallOfFame.runs')} · ${player.wickets} ${t('hallOfFame.wickets')}`;
  const points = `${Math.round(player.points)} ${t('hallOfFame.points')}`;
  const shareText = share == null ? null : t('hallOfFame.share', { percent: share });
  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityHint={t('hallOfFame.openHint')} onPress={onOpen}
        accessibilityLabel={[player.name, own ? t('hallOfFame.you') : null, player.team, figures, points, shareText].filter(Boolean).join(', ')}
        style={({ pressed }) => [styles.who, pressed && styles.pressed]}>
        <Text muted style={styles.place}>{place}</Text>
        <InitialsAvatar label={initialsOf(player.name)} imageUri={photo} size={dp(40)} />
        <View style={styles.names}>
          <Text style={styles.name} numberOfLines={2}>{player.name}</Text>
          <View style={styles.line}>
            <Text muted style={styles.small} numberOfLines={1}>{figures}</Text>
            {share == null ? null : <Text style={styles.share}>{`${share}%`}</Text>}
          </View>
          {share == null ? null : <VoteBar share={share} lead={lead} />}
        </View>
      </Pressable>
      {own ? <Text muted style={styles.own}>{t('hallOfFame.you')}</Text> : onVote ? (
        <VoteHeart name={player.name} voted={player.voted} onVote={onVote} />
      ) : share == null ? <Text style={styles.points}>{points}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: dp(10) },
  who: { flex: 1, minWidth: 0, minHeight: dp(48), flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pressed: { transform: [{ scale: 0.95 }] },
  names: { flex: 1, minWidth: 0, gap: dp(3) },
  name: { ...typography.bodyMd, fontWeight: '500' },
  small: { ...typography.bodySm, flexShrink: 1, fontVariant: ['tabular-nums'] },
  own: { ...typography.labelMd, paddingHorizontal: spacing.md },
  points: { ...typography.labelMd, fontVariant: ['tabular-nums'] },
  place: { ...typography.labelSm, minWidth: dp(16), textAlign: 'center', fontVariant: ['tabular-nums'] },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  share: { ...typography.labelSm, fontVariant: ['tabular-nums'] },
});
