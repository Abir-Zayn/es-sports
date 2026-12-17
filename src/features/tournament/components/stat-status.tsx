import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppIconTile, Button, Text } from '@/components/ui';
import { dp, radius, shadows, spacing, typography, useThemedStyles, type Palette } from '@/theme';

/** The shape of a leaderboard while it loads, so nothing jumps when the players arrive. */
export function StatSkeleton({ label }: { label: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.gap} accessible accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={[styles.block, { height: dp(168) }]} />
      <View style={styles.pair}>
        <View style={[styles.block, styles.half]} />
        <View style={[styles.block, styles.half]} />
      </View>
      <View style={[styles.block, { height: dp(264) }]} />
    </View>
  );
}

type MessageProps = {
  icon: ComponentType<{ size?: number; color?: string }>; title?: string; message: string;
  action?: string; onAction?: () => void;
};

/** Why there is no leaderboard to show, and what to do about it when something can be done. */
export function StatMessage({ icon, title, message, action, onAction }: MessageProps) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <AppIconTile icon={icon} size={dp(56)} iconSize={dp(24)} />
      <View style={styles.copy}>
        {title ? <Text style={styles.title}>{title}</Text> : null}
        <Text muted style={styles.message}>{message}</Text>
      </View>
      {action && onAction ? <Button label={action} variant="secondary" onPress={onAction} /> : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    gap: { gap: spacing.md },
    pair: { flexDirection: 'row', gap: spacing.md },
    block: { borderRadius: radius.lg, backgroundColor: colors.surfaceRaised },
    half: { flex: 1, height: dp(120) },
    card: { alignItems: 'center', gap: spacing.lg, padding: spacing.xl, borderRadius: radius.lg, backgroundColor: colors.surface, ...shadows.card },
    copy: { gap: spacing.xs },
    title: { ...typography.headlineMd, textAlign: 'center' },
    message: { ...typography.bodyMd, textAlign: 'center' },
  });
