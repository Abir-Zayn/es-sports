import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { dp, radius, useThemedStyles, type Palette } from '@/theme';

const MOVE_MS = 240;

/** A share of the votes, 0 to 100, that slides to its new length when votes change. */
export function VoteBar({ share, lead }: { share: number; /** The most votes: drawn in full colour. */ lead: boolean }) {
  const styles = useThemedStyles(createStyles);
  const still = useReducedMotion();
  const filled = useSharedValue(share);
  useEffect(() => {
    filled.set(withTiming(share, { duration: still ? 0 : MOVE_MS, easing: Easing.out(Easing.cubic) }));
  }, [share, still, filled]);
  const width = useAnimatedStyle(() => ({ width: `${filled.get()}%` }));
  return <View style={styles.track}><Animated.View style={[styles.fill, lead && styles.lead, width]} /></View>;
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    track: { flex: 1, height: dp(8), borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.surfaceRaised },
    fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.outline },
    lead: { backgroundColor: colors.primary },
  });
