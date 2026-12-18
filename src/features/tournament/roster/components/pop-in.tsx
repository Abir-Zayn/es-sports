import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

type PopProps = {
  /** Only something that just arrived plays; anything already there shows at rest. */
  play: boolean;
  delay?: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

/** Springs its content in from nothing, once, when it mounts. Still when the phone asks for less motion. */
export function PopIn({ play, delay = 0, style, children }: PopProps) {
  const moves = !useReducedMotion() && play;
  const shown = useSharedValue(moves ? 0 : 1);
  useEffect(() => {
    if (moves) shown.value = withDelay(delay, withSpring(1, { damping: 11, stiffness: 190 }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const motion = useAnimatedStyle(() => ({ opacity: Math.min(1, shown.value * 2), transform: [{ scale: shown.value }] }));
  return <Animated.View style={[style, motion]}>{children}</Animated.View>;
}

/** A ring that grows out from behind a round button and fades, once, when it mounts. */
export function Ripple({ color, size }: { color: string; size: number }) {
  const still = useReducedMotion();
  const spread = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) spread.value = withTiming(1, { duration: 650 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const motion = useAnimatedStyle(() => ({ opacity: 1 - spread.value, transform: [{ scale: interpolate(spread.value, [0, 1], [0.8, 1.8]) }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderColor: color }, motion]} />;
}
