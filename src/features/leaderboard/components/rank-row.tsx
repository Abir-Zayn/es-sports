import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { supportingFigure } from '@/features/tournament/components/stat-leaderboard';
import { dp, radius, spacing, typography, useThemedStyles, type Palette } from '@/theme';
import type { StatLeader } from '@/types/cricket';

/** A leader as one sentence for screen readers, e.g. "4. Rafi, Alpha XI, 51 runs, SR 170.0". */
export const leaderLabel = (leader: StatLeader, unit: string, secondaryHeading: string) =>
  `${leader.rank}. ${leader.name}, ${leader.team}, ${leader.value} ${unit}, ${supportingFigure(secondaryHeading, leader.secondary)}`;

type Props = {
  leader: StatLeader; unit: string; secondaryHeading: string; imageUri?: string | null;
  /** The viewer's own row, or their team's. */
  own?: boolean;
  /** Replaces the team line, as in the bar that says whose rank it is. */
  caption?: string;
  onOpen: (leader: StatLeader) => void;
};

/** One place on the leaderboard: rank, photo and name, then the ranked figure over the supporting one. */
export const RankRow = memo(function RankRow({ leader, unit, secondaryHeading, imageUri, own = false, caption, onOpen }: Props) {
  const styles = useThemedStyles(createStyles);
  const label = leaderLabel(leader, unit, secondaryHeading);
  return (
    <Pressable onPress={() => onOpen(leader)} accessibilityRole="button" accessibilityLabel={caption ? `${caption}: ${label}` : label}
      style={({ pressed }) => [styles.row, own && styles.own, pressed && styles.pressed]}>
      <Text style={[styles.rank, own && styles.ownInk]} numberOfLines={1}>{leader.rank}</Text>
      <InitialsAvatar label={leader.initials} tone="neutral" imageUri={imageUri} size={dp(40)} />
      <View style={styles.who}>
        <Text style={styles.name} numberOfLines={1}>{leader.name}</Text>
        <Text muted style={styles.small} numberOfLines={1}>{caption ?? leader.team}</Text>
      </View>
      <View style={styles.figures}>
        <Text style={[styles.value, own && styles.ownInk]}>{leader.value}<Text muted style={styles.small}>{` ${unit}`}</Text></Text>
        <Text muted style={styles.small}>{supportingFigure(secondaryHeading, leader.secondary)}</Text>
      </View>
    </Pressable>
  );
});

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    row: {
      minHeight: dp(64), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
      borderRadius: radius.md, backgroundColor: colors.surface,
    },
    own: { backgroundColor: colors.primarySoft },
    ownInk: { color: colors.link },
    pressed: { opacity: 0.6 },
    rank: { ...typography.labelMd, minWidth: dp(28), textAlign: 'center', color: colors.textMuted, fontVariant: ['tabular-nums'] },
    who: { flex: 1, minWidth: 0, gap: dp(2) },
    figures: { alignItems: 'flex-end' },
    name: typography.bodyMd,
    small: { ...typography.bodySm, fontVariant: ['tabular-nums'] },
    value: { ...typography.headlineMd, fontVariant: ['tabular-nums'] },
  });
