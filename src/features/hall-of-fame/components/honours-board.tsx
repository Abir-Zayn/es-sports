import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { AppIconTile, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, shadows, sizes, spacing, typography } from '@/theme';

import { BOARD } from './board-colors';

/** Varnish, and a lamp over the portraits. */
function BoardArt() {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
      <Defs>
        <LinearGradient id="hall-wood" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={BOARD.top} />
          <Stop offset="1" stopColor={BOARD.bottom} />
        </LinearGradient>
        <RadialGradient id="hall-lamp" cx="50" cy="38" r="46" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BOARD.gilt} stopOpacity={0.2} />
          <Stop offset="1" stopColor={BOARD.gilt} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill="url(#hall-wood)" />
      <Rect width="100" height="100" fill="url(#hall-lamp)" />
    </Svg>
  );
}

type Props = {
  title: string;
  /** The period on show; blank until it is known. */
  period: string;
  onOlder?: () => void; onNewer?: () => void;
  children: ReactNode;
};

/** The board the award is written on: its title, the period with arrows to the ones around it, then who won. */
export function HonoursBoard({ title, period, onOlder, onNewer, children }: Props) {
  const { t } = useTranslation();
  const arrow = (icon: typeof ChevronLeft, label: string, onPress?: () => void) => (
    // Its place is kept when there is nowhere to go, so the period stays centred.
    <View style={styles.arrow}>
      {onPress ? <AppIconTile icon={icon} backgroundColor={BOARD.wash} iconColor={BOARD.ink} accessibilityLabel={label} onPress={onPress} /> : null}
    </View>
  );
  return (
    <View style={styles.shadow}>
      <View style={styles.board}>
        <BoardArt />
        <View>
          <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit style={styles.title}>{title}</Text>
          <View style={styles.stepper}>
            {arrow(ChevronLeft, t('hallOfFame.older'), onOlder)}
            <Text style={styles.period} numberOfLines={1} accessibilityLiveRegion="polite">{period}</Text>
            {arrow(ChevronRight, t('hallOfFame.newer'), onNewer)}
          </View>
        </View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { borderRadius: radius.xl, backgroundColor: BOARD.bottom, ...shadows.card },
  board: { borderRadius: radius.xl, borderWidth: 1, borderColor: BOARD.edge, overflow: 'hidden', paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  title: { ...typography.displayMd, color: BOARD.gilt, textAlign: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  arrow: { width: sizes.iconButton, height: dp(48), justifyContent: 'center' },
  period: { ...typography.bodyMd, flex: 1, textAlign: 'center', color: BOARD.ink },
});
