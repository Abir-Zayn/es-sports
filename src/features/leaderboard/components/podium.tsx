import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { InitialsAvatar, Text } from '@/components/ui';
import { supportingFigure } from '@/features/tournament/components/stat-leaderboard';
import { MEDAL_INK, MEDALS } from '@/features/tournament/components/stat-spotlight';
import { dp, radius, shadows, spacing, typography, useThemedStyles, type Palette } from '@/theme';
import type { StatLeader } from '@/types/cricket';

import { leaderLabel } from './rank-row';

/** Second, first, third: the leader stands in the middle, on the tallest step. */
const STEPS = [
  { place: 1, height: dp(92), avatar: dp(56) },
  { place: 0, height: dp(120), avatar: dp(76) },
  { place: 2, height: dp(76), avatar: dp(56) },
] as const;

type Props = {
  /** Best first; only the first three are shown. */
  leaders: StatLeader[]; unit: string; secondaryHeading: string; images?: Record<string, string>; onOpen: (leader: StatLeader) => void;
};

/** The top three on a podium: photo and medal, then the step with the figure that put them there. */
export function Podium({ leaders, unit, secondaryHeading, images, onOpen }: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <Animated.View entering={FadeIn.duration(220)} style={styles.podium}>
      {STEPS.map(({ place, height, avatar }) => {
        const leader = leaders[place];
        if (!leader) return null;
        const first = place === 0;
        // By rank, not position: two players level on every count both wear gold.
        const medal = MEDALS[leader.rank - 1] ?? MEDALS[2];
        return (
          <Pressable key={leader.id ?? leader.name} onPress={() => onOpen(leader)} accessibilityRole="button"
            accessibilityLabel={leaderLabel(leader, unit, secondaryHeading)} style={({ pressed }) => [styles.column, pressed && styles.pressed]}>
            <View>
              <InitialsAvatar label={leader.initials} imageUri={leader.id ? images?.[leader.id] : null} size={avatar} borderColor={medal} borderWidth={dp(3)} />
              <View style={[styles.medal, { backgroundColor: medal }]}><Text style={styles.medalText}>{leader.rank}</Text></View>
            </View>
            <View style={styles.who}>
              <Text style={styles.name} numberOfLines={2}>{leader.name}</Text>
              <Text muted style={styles.small} numberOfLines={1}>{leader.team}</Text>
            </View>
            <View style={[styles.step, { minHeight: height }, first && styles.firstStep]}>
              <Text style={[styles.value, first && styles.firstValue]} numberOfLines={1} adjustsFontSizeToFit>{leader.value}</Text>
              <Text style={[styles.small, styles.stepText]} numberOfLines={1}>{unit}</Text>
              <Text muted style={styles.small} numberOfLines={1}>{supportingFigure(secondaryHeading, leader.secondary)}</Text>
            </View>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    podium: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: spacing.sm, paddingTop: spacing.sm },
    // A list of one or two keeps the width of a third, so the step never becomes a banner.
    column: { flex: 1, minWidth: 0, maxWidth: dp(128), alignItems: 'center', gap: spacing.sm },
    pressed: { transform: [{ scale: 0.95 }] },
    who: { alignSelf: 'stretch', alignItems: 'center' },
    name: { ...typography.bodyMd, textAlign: 'center' },
    small: { ...typography.bodySm, textAlign: 'center', fontVariant: ['tabular-nums'] },
    step: {
      alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs, paddingVertical: spacing.sm,
      borderRadius: radius.md, backgroundColor: colors.surface, ...shadows.card,
    },
    firstStep: { backgroundColor: colors.primarySoft },
    value: typography.numeralStat,
    firstValue: { color: colors.link },
    stepText: { color: colors.text },
    medal: {
      position: 'absolute', right: -dp(4), bottom: -dp(4), minWidth: dp(24), height: dp(24), borderRadius: radius.pill,
      borderWidth: 2, borderColor: colors.background, alignItems: 'center', justifyContent: 'center',
    },
    medalText: { ...typography.labelSm, color: MEDAL_INK },
  });
