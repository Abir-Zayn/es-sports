import House from 'lucide-react-native/icons/house';
import Plus from 'lucide-react-native/icons/plus';
import Trophy from 'lucide-react-native/icons/trophy';
import User from 'lucide-react-native/icons/user';
import { TabTrigger, type TabTriggerSlotProps } from 'expo-router/ui';
import { type ComponentRef, type ComponentType, type Ref, useCallback, useMemo, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { useTranslation } from '@/i18n';
import { dp, shadows, sizes, useTheme, useThemedStyles, type Palette } from '@/theme';

import { BallIcon } from './ball-icon';

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** Space a screen should leave at its bottom so content clears the docked curved bar and raised button. */
export const BOTTOM_NAV_CLEARANCE = 96;
const NAV_HEIGHT = 68;
const CREATE_OVERHANG = 15;
export const CREATE_SIZE = 58;
/**
 * Distance from the bar's content bottom (above safe-area inset) to the centre of the raised + button.
 * The button protrudes `CREATE_OVERHANG` above the arch peak, so its centre sits at `CREATE_SIZE / 2 - CREATE_OVERHANG`.
 */
export const CREATE_CENTRE_FROM_BAR_BOTTOM = NAV_HEIGHT - (CREATE_SIZE / 2 - CREATE_OVERHANG);

type TabButtonProps = TabTriggerSlotProps & { label: string; icon: IconComponent };

function TabButton({ label, icon: Icon, isFocused, ref, ...props }: TabButtonProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const color = isFocused ? colors.primary : colors.textMuted;
  return (
    // The router types `ref` against a different element type than Pressable's; they are the same host view.
    <Pressable
      {...props}
      ref={ref as unknown as Ref<ComponentRef<typeof Pressable>>}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(isFocused) }}
      style={[styles.tab, !isFocused && styles.inactive]}
    >
      <Icon size={sizes.icon} color={color} strokeWidth={2.2} />
    </Pressable>
  );
}

/**
 * Builds the SVG path for a full-width docked bottom bar with rounded top shoulders and a gentle
 * convex arch peaking in the center beneath the raised coral Create button.
 */
export function buildDockedArchPath(width: number, height: number, cornerRadius = 28): string {
  const safeWidth = Math.max(width, 200);
  const safeHeight = Math.max(height, 48);
  const yPeak = 0.5;
  const yShoulder = 14;
  const r = Math.min(cornerRadius, safeWidth / 4, Math.max(8, safeHeight - yShoulder));
  const cx = safeWidth / 2;
  // Quadratic midpoint is 0.5 * yShoulder + 0.5 * cy; setting cy = 2 * yPeak - yShoulder peaks cleanly at yPeak.
  const cy = 2 * yPeak - yShoulder;
  const yBottom = safeHeight + 1;

  return [
    `M 0 ${yBottom.toFixed(2)}`,
    `L 0 ${(yShoulder + r).toFixed(2)}`,
    `Q 0 ${(yShoulder + 2).toFixed(2)} ${r.toFixed(2)} ${yShoulder.toFixed(2)}`,
    `Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${(safeWidth - r).toFixed(2)} ${yShoulder.toFixed(2)}`,
    `Q ${safeWidth.toFixed(2)} ${(yShoulder + 2).toFixed(2)} ${safeWidth.toFixed(2)} ${(yShoulder + r).toFixed(2)}`,
    `L ${safeWidth.toFixed(2)} ${yBottom.toFixed(2)}`,
    'Z',
  ].join(' ');
}

/** Docked five-slot bar: Home, Tournaments, raised circular Create CTA, Matches, Profile. */
export function BottomNav({ onCreate }: { onCreate: () => void }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { width: windowWidth } = useWindowDimensions();
  const defaultWidth = Math.max(0, windowWidth);
  const [layoutWidth, setLayoutWidth] = useState<number | null>(null);
  const barWidth = layoutWidth && layoutWidth > 0 ? layoutWidth : defaultWidth;
  const totalHeight = NAV_HEIGHT + insets.bottom;

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0 && Math.abs(w - (layoutWidth ?? defaultWidth)) > 1) {
      setLayoutWidth(w);
    }
  }, [layoutWidth, defaultWidth]);

  const pathData = useMemo(() => buildDockedArchPath(barWidth, totalHeight), [barWidth, totalHeight]);

  return (
    <View
      style={[styles.bar, { height: totalHeight, paddingBottom: insets.bottom }]}
      accessibilityRole="tablist"
      onLayout={onLayout}
      pointerEvents="box-none"
    >
      <Svg width={barWidth} height={totalHeight} style={styles.svgBackground} pointerEvents="none">
        <Path d={pathData} fill={colors.surface} stroke={colors.border} strokeWidth={1} />
      </Svg>
      <TabTrigger name="home" asChild>
        <TabButton label={t('nav.home')} icon={House} />
      </TabTrigger>
      <TabTrigger name="tournaments" asChild>
        <TabButton label={t('nav.tournaments')} icon={Trophy} />
      </TabTrigger>
      <View style={styles.createSlot} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('nav.create')}
          onPress={onCreate}
          style={({ pressed }) => [styles.create, pressed && styles.pressed]}
        >
          <Plus size={dp(26)} color={colors.primaryText} strokeWidth={2.5} />
        </Pressable>
      </View>
      <TabTrigger name="matches" asChild>
        <TabButton label={t('nav.matches')} icon={BallIcon} />
      </TabTrigger>
      <TabTrigger name="profile" asChild>
        <TabButton label={t('nav.profile')} icon={User} />
      </TabTrigger>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    bar: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      flexDirection: 'row',
      alignItems: 'center',
      overflow: 'visible',
    },
    svgBackground: {
      position: 'absolute',
      top: 0,
      left: 0,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      height: NAV_HEIGHT,
      paddingTop: dp(10),
    },
    inactive: { opacity: 0.55 },
    createSlot: {
      flex: 1,
      alignItems: 'center',
      height: NAV_HEIGHT,
      overflow: 'visible',
    },
    create: {
      position: 'absolute',
      top: -CREATE_OVERHANG,
      width: CREATE_SIZE,
      height: CREATE_SIZE,
      borderRadius: CREATE_SIZE / 2,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.primary,
    },
    pressed: { transform: [{ scale: 0.95 }] },
  });
