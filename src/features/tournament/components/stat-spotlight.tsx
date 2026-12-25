import { Pressable, StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { dp, radius, shadows, spacing, typography, useThemedStyles, type Palette } from '@/theme';
import type { StatLeader } from '@/types/cricket';

import { supportingFigure } from './stat-leaderboard';

/** Gold, silver and bronze stay the same in both themes. */
export const MEDALS = ['#FFC83D', '#C9D2CE', '#E0915A'] as const;
export const MEDAL_INK = '#0A0E0D';

type Props = {
  /** The leaderboard, best first. Only the first three are shown. */
  leaders: StatLeader[]; unit: string; secondaryHeading: string; photos?: Record<string, string>;
  onPressPlayer: (leader: StatLeader) => void;
};

/** The top three: the leader across the full width with the largest figure, then second and third side by side. */
export function StatSpotlight({ leaders, unit, secondaryHeading, photos, onPressPlayer }: Props) {
  const styles = useThemedStyles(createStyles);
  const [first, ...runnersUp] = leaders.slice(0, 3);
  if (!first) return null;

  const pressable = (leader: StatLeader) => ({
    disabled: !leader.id, onPress: () => onPressPlayer(leader), accessible: true, accessibilityRole: leader.id ? 'button' as const : undefined,
    accessibilityLabel: `${leader.rank}. ${leader.name}, ${leader.team}, ${leader.value} ${unit}, ${supportingFigure(secondaryHeading, leader.secondary)}`,
  });
  const avatar = (leader: StatLeader, size: number) => {
    // By rank, not position: two players level on every count both wear gold.
    const medal = MEDALS[leader.rank - 1] ?? MEDALS[2];
    return (
      <View>
        <InitialsAvatar label={leader.initials} imageUri={leader.id ? photos?.[leader.id] : null} size={size} borderColor={medal} borderWidth={dp(3)} />
        <View style={[styles.medal, { backgroundColor: medal }]}><Text style={styles.medalText}>{leader.rank}</Text></View>
      </View>
    );
  };

  return (
    <View style={styles.gap}>
      <Pressable {...pressable(first)} style={({ pressed }) => [styles.card, styles.first, pressed && styles.pressed]}>
        <View style={styles.person}>
          {avatar(first, dp(72))}
          <View style={styles.who}>
            <Text style={styles.firstName} numberOfLines={2}>{first.name}</Text>
            <Text muted style={styles.small} numberOfLines={1}>{first.team}</Text>
          </View>
        </View>
        <View style={styles.figure}>
          <Text style={styles.firstValue} numberOfLines={1} adjustsFontSizeToFit>{first.value}</Text>
          <Text muted style={styles.unit}>{unit}</Text>
          <Text muted style={styles.small}>{supportingFigure(secondaryHeading, first.secondary)}</Text>
        </View>
      </Pressable>
      {runnersUp.length > 0 ? (
        <View style={styles.pair}>
          {runnersUp.map((leader) => (
            <Pressable key={leader.id ?? leader.name} {...pressable(leader)} style={({ pressed }) => [styles.card, styles.runnerUp, pressed && styles.pressed]}>
              <View style={styles.runnerTop}>
                {avatar(leader, dp(48))}
                <View style={styles.runnerFigure}>
                  <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>{leader.value}</Text>
                  <Text muted style={styles.small}>{supportingFigure(secondaryHeading, leader.secondary)}</Text>
                </View>
              </View>
              <View>
                <Text style={styles.name} numberOfLines={1}>{leader.name}</Text>
                <Text muted style={styles.small} numberOfLines={1}>{leader.team}</Text>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    gap: { gap: spacing.md },
    card: { borderRadius: radius.lg, backgroundColor: colors.surface, ...shadows.card },
    pressed: { transform: [{ scale: 0.98 }] },
    first: { padding: spacing.lg, gap: spacing.lg },
    person: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
    who: { flex: 1, minWidth: 0, gap: dp(2) },
    firstName: typography.headlineLg,
    figure: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
    firstValue: { ...typography.displayLg, flexShrink: 1, color: colors.link, fontVariant: ['tabular-nums'] },
    unit: { ...typography.bodyMd, flex: 1 },
    pair: { flexDirection: 'row', gap: spacing.md },
    runnerUp: { flex: 1, minWidth: 0, padding: spacing.md, gap: spacing.md },
    runnerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    runnerFigure: { flexShrink: 1, alignItems: 'flex-end' },
    value: typography.numeralStat,
    name: typography.bodyMd,
    small: { ...typography.bodySm, fontVariant: ['tabular-nums'] },
    medal: {
      position: 'absolute', right: -dp(4), bottom: -dp(4), width: dp(22), height: dp(22), borderRadius: radius.pill,
      borderWidth: 2, borderColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    },
    medalText: { ...typography.labelSm, color: MEDAL_INK },
  });
