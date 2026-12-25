import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { AppIconTile, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, shadows, spacing, typography } from '@/theme';

import { BatBallArt } from './bat-ball-art';
import { BOARD } from './board-colors';

/** The night ground, with light spilling from the ball. */
function BoardGround() {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
      <Defs>
        <LinearGradient id="hall-night" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={BOARD.top} />
          <Stop offset="1" stopColor={BOARD.bottom} />
        </LinearGradient>
        <RadialGradient id="hall-light" cx="78" cy="30" r="60" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BOARD.glow} stopOpacity={0.3} />
          <Stop offset="1" stopColor={BOARD.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill="url(#hall-night)" />
      <Rect width="100" height="100" fill="url(#hall-light)" />
    </Svg>
  );
}

type Props = {
  title: string;
  /** The period on show; blank until it is known. */
  period: string;
  onOlder?: () => void; onNewer?: () => void;
  /** Read out in place of the period while it loads. */
  loading?: string;
  /** For a board with no winner: what a screen reader hears, and the way forward. */
  empty?: { label: string; action: string; onAction: () => void };
  children?: ReactNode;
};

/** The board the award is written on: its title and period beside the bat and ball, then who won. */
export function HonoursBoard({ title, period, onOlder, onNewer, loading, empty, children }: Props) {
  const { t } = useTranslation();
  // The one that leads nowhere stays, dimmed, so the other never moves under a thumb.
  const arrow = (icon: typeof ChevronLeft, label: string, onPress?: () => void) => (onPress
    ? <AppIconTile icon={icon} backgroundColor={BOARD.wash} iconColor={BOARD.ink} accessibilityLabel={label} onPress={onPress} />
    : <View style={styles.spent}><AppIconTile icon={icon} backgroundColor={BOARD.wash} iconColor={BOARD.ink} /></View>);
  return (
    <View style={styles.shadow}>
      <View style={styles.board}>
        <BoardGround />
        <View style={styles.hero}>
          <View style={styles.art}><BatBallArt /></View>
          <View style={styles.words}>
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
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { borderRadius: radius.xl, backgroundColor: BOARD.bottom, ...shadows.card },
  board: { borderRadius: radius.xl, borderWidth: 1, borderColor: BOARD.edge, overflow: 'hidden', padding: spacing.lg, gap: spacing.lg },
  hero: { minHeight: dp(164), justifyContent: 'center' },
  art: { position: 'absolute', top: -spacing.lg, right: -spacing.lg, bottom: -spacing.lg, width: '64%' },
  words: { width: '56%', gap: spacing.xs },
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
