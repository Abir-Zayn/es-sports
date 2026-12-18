import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { dp, spacing, useTheme } from '@/theme';

/** Long enough for a closing sheet to clear, so the arrival is seen. */
export const ARRIVE_DELAY_MS = 220;
const FILL_MS = 1500;
/** The share of that spent rising; the rest is a small swell once full. */
const RISEN = 0.82;

/** The tournament's places as a centred row of dots, one filled per team. A team that joins while it shows pours in. */
export function SlotMeter({ filled, total }: { filled: number; total: number }) {
  const { colors } = useTheme();
  // The fewest filled so far: any dot past it was filled while this showed, also after a team was removed.
  const [settled, setSettled] = useState(filled);
  if (filled < settled) setSettled(filled);
  const size = total > 24 ? dp(7) : total > 12 ? dp(9) : dp(11);
  return (
    <View style={styles.meter} accessible accessibilityRole="progressbar"
      accessibilityLabel={`${filled} of ${total} teams added`} accessibilityValue={{ min: 0, max: total, now: filled }}>
      {Array.from({ length: total }, (_, place) => (
        <View key={place} style={{ width: size, height: size }}>
          {place < filled ? <Water size={size} pours={place >= settled} /> : <View style={[styles.dot, { borderRadius: size / 2, backgroundColor: colors.border }]} />}
        </View>
      ))}
    </View>
  );
}

/**
 * A dot filling with water. The water is a rounded square wider than the dot that turns as it rises, so its edge
 * crosses the dot as a wave. Only transforms move, off the JS thread.
 */
function Water({ size, pours }: { size: number; pours: boolean }) {
  const { colors } = useTheme();
  const moves = !useReducedMotion() && pours;
  const level = useSharedValue(moves ? 0 : 1);
  useEffect(() => {
    if (moves) level.value = withDelay(ARRIVE_DELAY_MS, withTiming(1, { duration: FILL_MS, easing: Easing.linear }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const side = size * 2.4;
  const dot = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(level.value, [0, RISEN, 0.91, 1], [1, 1, 1.25, 1]) }] }));
  // 1.7 dots down, the water's top edge touches the bottom of the dot; by 0.6 it covers the dot at any angle.
  const water = useAnimatedStyle(() => ({
    transform: [{ translateY: size * interpolate(level.value, [0, RISEN], [1.7, 0.6], Extrapolation.CLAMP) }, { rotate: `${level.value * 360}deg` }],
  }));
  return (
    <Animated.View style={[styles.dot, { borderRadius: size / 2, backgroundColor: colors.border }, dot]}>
      <Animated.View style={[{ position: 'absolute', left: (size - side) / 2, top: (size - side) / 2, width: side, height: side, borderRadius: side * 0.35, backgroundColor: colors.primary }, water]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  meter: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: dp(5), flexShrink: 1, paddingVertical: spacing.xs },
  dot: { flex: 1, overflow: 'hidden' },
});
