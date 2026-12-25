import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppIconTile, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, spacing, typography } from '@/theme';

import { BOARD } from './board-colors';

type Props = {
  title: string;
  /** The period on show; blank until it is known. */
  period: string;
  onOlder?: () => void; onNewer?: () => void;
  /** Read out in place of the period while it loads. */
  loading?: string;
  /** For an award with no winner: what a screen reader hears, and the way forward. */
  empty?: { label: string; action: string; onAction: () => void };
  children?: ReactNode;
};

/** One award on the board: its title and period beside the bat and ball, then who won. */
export function BoardSlide({ title, period, onOlder, onNewer, loading, empty, children }: Props) {
  const { t } = useTranslation();
  // The one that leads nowhere stays, dimmed, so the other never moves under a thumb.
  const arrow = (icon: typeof ChevronLeft, label: string, onPress?: () => void) => (onPress
    ? <AppIconTile icon={icon} backgroundColor={BOARD.wash} iconColor={BOARD.ink} accessibilityLabel={label} onPress={onPress} />
    : <View style={styles.spent}><AppIconTile icon={icon} backgroundColor={BOARD.wash} iconColor={BOARD.ink} /></View>);
  return (
    <View style={styles.slide}>
      <View style={styles.hero}>
        <Text accessibilityRole="header" numberOfLines={3} style={styles.title}>{title}</Text>
        <Text style={styles.period} numberOfLines={1} accessibilityLiveRegion="polite"
          accessibilityLabel={loading ?? (empty ? `${period}. ${empty.label}` : period)} accessibilityState={{ busy: !!loading }}>{period}</Text>
        {onOlder || onNewer ? (
          <View style={styles.arrows}>
            {arrow(ChevronLeft, t('hallOfFame.older'), onOlder)}
            {arrow(ChevronRight, t('hallOfFame.newer'), onNewer)}
          </View>
        ) : null}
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
  slide: { padding: spacing.lg, paddingBottom: spacing.sm, gap: spacing.lg },
  hero: { width: '56%', minHeight: dp(156), justifyContent: 'center', gap: spacing.xs },
  title: { ...typography.displayMd, color: BOARD.ink },
  period: { ...typography.bodyMd, color: BOARD.electric },
  arrows: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  spent: { opacity: 0.35 },
  action: {
    alignSelf: 'flex-start', minHeight: dp(34), justifyContent: 'center', marginTop: spacing.sm, paddingHorizontal: dp(14),
    borderRadius: radius.pill, backgroundColor: BOARD.action,
  },
  actionText: { ...typography.labelMd, color: BOARD.actionText },
  pressed: { transform: [{ scale: 0.95 }] },
});
