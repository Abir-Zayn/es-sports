import { useLayoutEffect, useState, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { FadeInLeft, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

const ENTER_MS = 220;
/** How far, or how fast, a swipe must go to change section. */
const SWIPE_DISTANCE = 64;
const SWIPE_SPEED = 600;
/** The page follows the finger at a fraction of its speed, less where there is no section that way. */
const FOLLOW = 0.35;
const FOLLOW_AT_END = 0.1;

type Props = { index: number; count: number; onChange: (index: number) => void; style?: StyleProp<ViewStyle>; children: ReactNode };

/**
 * Shows one section at a time. A sideways swipe moves to the next one, which slides in from the side it lives on; a tab
 * tap gets the same slide. Only the visible section is mounted, and the movement runs on the UI thread.
 */
export function SectionPager({ index, count, onChange, style, children }: Props) {
  const still = useReducedMotion();
  const x = useSharedValue(0);
  // The side the current section came from; 0 is the first one, which the page transition already brings in.
  const [shown, setShown] = useState({ index, from: 0 });
  if (shown.index !== index) setShown({ index, from: Math.sign(index - shown.index) });

  // The new section starts transparent, so dropping the drag offset here is not seen.
  useLayoutEffect(() => { x.set(0); }, [index, x]);

  const pan = usePanGesture({
    testID: 'section-swipe',
    // Sideways only: a vertical scroll, or a row of chips that scrolls itself, takes the touch first.
    activeOffsetX: [-20, 20],
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      if (still) return;
      const next = index + (e.translationX < 0 ? 1 : -1);
      x.set(e.translationX * (next < 0 || next >= count ? FOLLOW_AT_END : FOLLOW));
    },
    onDeactivate: (e) => {
      'worklet';
      const next = index + (e.translationX < 0 ? 1 : -1);
      const sameWay = e.translationX * e.velocityX > 0;
      const far = Math.abs(e.translationX) > SWIPE_DISTANCE || (sameWay && Math.abs(e.velocityX) > SWIPE_SPEED);
      if (!e.canceled && far && next >= 0 && next < count) scheduleOnRN(onChange, next);
      else x.set(withTiming(0, { duration: ENTER_MS }));
    },
  });
  const follow = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const entering = shown.from === 0 ? undefined : (shown.from > 0 ? FadeInRight : FadeInLeft).duration(ENTER_MS);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.fill, follow]}>
        <Animated.View key={index} entering={entering} style={[styles.fill, style]}>{children}</Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

// Fills the screen, so a short section can be swiped from its empty space too.
const styles = StyleSheet.create({ fill: { flexGrow: 1 } });
