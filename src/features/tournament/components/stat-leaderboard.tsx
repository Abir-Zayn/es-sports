import { Pressable, StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { dp, radius, shadows, spacing, typography, useThemedStyles, type Palette } from '@/theme';
import type { StatLeader } from '@/types/cricket';

/** Column headings as words that read beside their number. */
const WORDS: Record<string, string> = { SR: 'SR', RUNS: 'Runs', BALLS: 'Balls', ECON: 'Econ', OVERS: 'Overs' };

/** The second figure with its name, e.g. "SR 142.1", or the match it came from, e.g. "20 ov match". */
export const supportingFigure = (heading: string, value: string): string =>
  heading === 'MATCH' ? `${value} match` : `${WORDS[heading] ?? heading} ${value}`;

type Props = {
  leaders: StatLeader[]; unit: string; secondaryHeading: string; photos?: Record<string, string>;
  onPressPlayer: (leader: StatLeader) => void;
};

/** The players below the top three, one row each: rank, player and team, then the ranked figure over the supporting one. */
export function StatLeaderboard({ leaders, unit, secondaryHeading, photos, onPressPlayer }: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.list}>
      {leaders.map((leader, i) => {
        const supporting = supportingFigure(secondaryHeading, leader.secondary);
        return (
          <Pressable key={leader.id ?? `${leader.rank}-${leader.name}`} disabled={!leader.id} onPress={() => onPressPlayer(leader)}
            accessibilityRole={leader.id ? 'button' : undefined} accessible
            accessibilityLabel={`${leader.rank}. ${leader.name}, ${leader.team}, ${leader.value} ${unit}, ${supporting}`}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
            <Text style={styles.rank}>{leader.rank}</Text>
            <InitialsAvatar label={leader.initials} tone="neutral" imageUri={leader.id ? photos?.[leader.id] : null} size={dp(40)} />
            {/* The line starts at the name, so the ranks and photos read as one column. */}
            <View style={[styles.body, i > 0 && styles.divider]}>
              <View style={styles.who}>
                <Text style={styles.name} numberOfLines={1}>{leader.name}</Text>
                <Text muted style={styles.small} numberOfLines={1}>{leader.team}</Text>
              </View>
              <View style={styles.figures}>
                <Text style={styles.value}>{leader.value}</Text>
                <Text muted style={styles.small}>{supporting}</Text>
              </View>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    list: { borderRadius: radius.lg, backgroundColor: colors.surface, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs, ...shadows.card },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    pressed: { opacity: 0.6 },
    body: { flex: 1, minWidth: 0, minHeight: dp(64), paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    who: { flex: 1, minWidth: 0, gap: dp(2) },
    figures: { alignItems: 'flex-end' },
    rank: { ...typography.labelMd, minWidth: dp(20), textAlign: 'center', color: colors.textMuted, fontVariant: ['tabular-nums'] },
    name: typography.bodyMd,
    small: { ...typography.bodySm, fontVariant: ['tabular-nums'] },
    value: { ...typography.headlineMd, fontVariant: ['tabular-nums'] },
  });
