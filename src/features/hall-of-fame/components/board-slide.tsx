import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { dp, radius, spacing, typography } from '@/theme';

import { BOARD } from './board-colors';

type Props = {
  title: string;
  /** The period on show; blank until it is known. */
  period: string;
  /** Read out in place of the period while it loads. */
  loading?: string;
  /** For an award with no winner: what a screen reader hears, and the way forward. */
  empty?: { label: string; action: string; onAction: () => void };
  children?: ReactNode;
};

/** One award on the board: its title and period, with who won right below. */
export function BoardSlide({ title, period, loading, empty, children }: Props) {
  return (
    <View style={styles.slide}>
      <View style={styles.hero}>
        <Text accessibilityRole="header" numberOfLines={3} style={styles.title}>{title}</Text>
        <Text style={styles.period} numberOfLines={1} accessibilityLiveRegion="polite"
          accessibilityLabel={loading ?? (empty ? `${period}. ${empty.label}` : period)} accessibilityState={{ busy: !!loading }}>{period}</Text>
        {empty ? (
          <Pressable accessibilityRole="button" onPress={empty.onAction} hitSlop={dp(8)}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}>
            <Text style={styles.actionText}>{empty.action}</Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  slide: { padding: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  hero: { width: '56%', minHeight: dp(112), justifyContent: 'center', gap: spacing.xs },
  title: { ...typography.displayMd, color: BOARD.ink },
  period: { ...typography.bodyMd, color: BOARD.electric },
  action: {
    alignSelf: 'flex-start', minHeight: dp(34), justifyContent: 'center', marginTop: spacing.sm, paddingHorizontal: dp(14),
    borderRadius: radius.pill, backgroundColor: BOARD.action,
  },
  actionText: { ...typography.labelMd, color: BOARD.actionText },
  pressed: { transform: [{ scale: 0.95 }] },
});
