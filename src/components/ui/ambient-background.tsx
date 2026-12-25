import { memo, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { dp, useTheme, type ColorScheme, type Palette } from '@/theme';

type GlowProps = {
  colors: Palette;
  scheme: ColorScheme;
};

/**
 * Static top-right and bottom-left radial edge glows.
 * Memoized and drawn with SVG gradients (no blur filters) so it stays 60fps on low-end devices.
 */
const EdgeGlowLayer = memo(function EdgeGlowLayer({ colors, scheme }: GlowProps) {
  const isDark = scheme === 'dark';
  const topPrimaryOpacity = isDark ? 0.22 : 0.13;
  const topMidColor = isDark ? colors.primarySoft : colors.primaryTint;
  const topMidOpacity = isDark ? 0.18 : 0.06;
  const bottomPrimaryOpacity = isDark ? 0.18 : 0.1;
  const bottomMidColor = isDark ? colors.primarySoft : colors.primaryTint;
  const bottomMidOpacity = isDark ? 0.16 : 0.05;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg style={styles.topRight} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <RadialGradient id="ambientTopRight" cx="100%" cy="0%" rx="100%" ry="100%">
            <Stop offset="0" stopColor={colors.primary} stopOpacity={topPrimaryOpacity} />
            <Stop offset="0.48" stopColor={topMidColor} stopOpacity={topMidOpacity} />
            <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#ambientTopRight)" />
      </Svg>

      <Svg style={styles.bottomLeft} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <RadialGradient id="ambientBottomLeft" cx="0%" cy="100%" rx="100%" ry="100%">
            <Stop offset="0" stopColor={colors.primary} stopOpacity={bottomPrimaryOpacity} />
            <Stop offset="0.5" stopColor={bottomMidColor} stopOpacity={bottomMidOpacity} />
            <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#ambientBottomLeft)" />
      </Svg>
    </View>
  );
});

/** Screen backdrop providing the solid theme background plus low-opacity top-right and bottom-left radial glows. */
export function AmbientBackground({ children }: { children: ReactNode }) {
  const { colors, scheme } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <EdgeGlowLayer colors={colors} scheme={scheme} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  topRight: { position: 'absolute', top: 0, right: 0, width: dp(320), height: dp(320) },
  bottomLeft: { position: 'absolute', bottom: 0, left: 0, width: dp(300), height: dp(300) },
});
