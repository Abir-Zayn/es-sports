import { Image } from 'expo-image';
import { useEffect, useRef } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

import { palettes } from '@/theme';

// The splash is always the light Coral Daylight brand screen, whatever the device theme.
const colors = palettes.light;

// The native splash is only the page background (a blank image in app.json), so the mark fades in here.
const MARK_HEIGHT = 150;
// The logo image is 720×369.
const MARK_WIDTH = Math.round((MARK_HEIGHT * 720) / 369);
const BAR_WIDTH = 120;
const MIN_VISIBLE_MS = 1900;
const FADE_OUT_MS = 240;
const easeOut = Easing.out(Easing.cubic);
const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

// Transparent logo; works on the light background.
const mark = require('../../../assets/images/splash/logo.png');

type Props = {
  /** True once everything the first screen needs (later the restored session) is loaded. */
  ready: boolean;
  /** Called after the fade-out, when the splash can be unmounted. */
  onDone: () => void;
  /** Called on first layout, when the native splash can hide: the first frames are identical. */
  onShown: () => void;
};

export function AnimatedSplash({ ready, onDone, onShown }: Props) {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const startedAt = useRef(0);

  const markIn = useSharedValue(reduceMotion ? 1 : 0);
  const progress = useSharedValue(0);
  const screen = useSharedValue(1);

  useEffect(() => {
    startedAt.current = Date.now();
    if (!reduceMotion) markIn.value = withTiming(1, { duration: 500, easing: easeOut });
    progress.value = withTiming(0.8, { duration: 1700, easing: Easing.linear });
  }, [reduceMotion, markIn, progress]);

  useEffect(() => {
    if (!ready) return;
    const elapsed = Date.now() - startedAt.current;
    const wait = (target: number) => Math.max(0, target - elapsed);

    const finish = setTimeout(() => {
      progress.value = withTiming(1, { duration: 160, easing: Easing.linear });
      screen.value = withDelay(160, withTiming(0, { duration: reduceMotion ? 0 : FADE_OUT_MS }));
    }, wait(MIN_VISIBLE_MS));

    const done = setTimeout(onDone, wait(MIN_VISIBLE_MS) + 160 + (reduceMotion ? 0 : FADE_OUT_MS));

    return () => {
      clearTimeout(finish);
      clearTimeout(done);
    };
  }, [ready, reduceMotion, onDone, progress, screen]);

  const markStyle = useAnimatedStyle(() => ({
    opacity: markIn.value,
    transform: [{ scale: 0.92 + markIn.value * 0.08 }],
  }));
  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.value - 1) * BAR_WIDTH }],
  }));
  const screenStyle = useAnimatedStyle(() => ({ opacity: screen.value }));

  const centerX = width / 2;

  return (
    <Animated.View style={[styles.root, screenStyle]} onLayout={onShown}>
      <Pitch width={width} height={height} />

      <Animated.View style={[styles.mark, { top: height / 2 - MARK_HEIGHT / 2, left: centerX - MARK_WIDTH / 2 }, markStyle]}>
        <Image source={mark} style={styles.layer} contentFit="contain" accessibilityLabel="ES Sports" />
      </Animated.View>

      <View style={[styles.track, { left: centerX - BAR_WIDTH / 2, top: height - 150 }]}>
        <Animated.View style={[styles.fill, barStyle]} />
      </View>
    </Animated.View>
  );
}

/** Pitch markings: two lines the width of the bar apart, and a pair of creases at each end. */
function Pitch({ width, height }: { width: number; height: number }) {
  const x = width / 2 - BAR_WIDTH / 2;
  const crease = { left: width / 2 - 90, width: 180 };
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[styles.line, styles.vertical, { left: x }]} />
      <View style={[styles.line, styles.vertical, { left: x + BAR_WIDTH }]} />
      {[0.13, 0.18, 0.82, 0.87].map((at) => (
        <View key={at} style={[styles.line, styles.horizontal, crease, { top: height * at }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...fill, backgroundColor: colors.background, zIndex: 100 },
  mark: { position: 'absolute', width: MARK_WIDTH, height: MARK_HEIGHT },
  layer: { ...fill },
  track: { position: 'absolute', width: BAR_WIDTH, height: 4, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.border },
  fill: { flex: 1, backgroundColor: colors.primary },
  line: { position: 'absolute', backgroundColor: colors.primary, opacity: 0.1 },
  vertical: { top: 0, bottom: 0, width: 1 },
  horizontal: { height: 1 },
});
