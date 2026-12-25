import Heart from 'lucide-react-native/icons/heart';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { useTranslation } from '@/i18n';
import { dp, radius, useTheme } from '@/theme';

const SPARKS = 8;
const SPARK_RADIUS = 40;
const SPARK_GAP = (2 * Math.PI * SPARK_RADIUS) / SPARKS;
const BURST_MS = 460;

type Props = { name: string; voted: boolean; onVote: (vote: boolean) => void };

/** A heart that is the vote: tapped, it fills and pops with a ring of sparks; tapped again, it empties. */
export function VoteHeart({ name, voted, onVote }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const still = useReducedMotion();
  const size = useSharedValue(1);
  /** 0 to 1 as the sparks fly out; at either end there are none. */
  const burst = useSharedValue(1);

  function press() {
    onVote(!voted);
    if (still) return;
    if (voted) {
      size.set(withSequence(withTiming(0.8, { duration: 90 }), withTiming(1, { duration: 140 })));
      return;
    }
    size.set(withSequence(withTiming(0.7, { duration: 80 }), withTiming(1.3, { duration: 150, easing: Easing.out(Easing.cubic) }), withTiming(1, { duration: 170 })));
    burst.set(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: BURST_MS, easing: Easing.out(Easing.cubic) })));
  }

  const heart = useAnimatedStyle(() => ({ transform: [{ scale: size.get() }] }));
  const sparks = useAnimatedStyle(() => ({ opacity: 1 - burst.get(), transform: [{ scale: 0.35 + 0.75 * burst.get() }] }));
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: voted }} hitSlop={dp(4)} onPress={press}
      accessibilityLabel={t(voted ? 'hallOfFame.unvoteA11y' : 'hallOfFame.voteA11y', { name })}
      style={[styles.button, { backgroundColor: voted ? colors.primarySoft : colors.surfaceRaised }]}>
      <Animated.View style={[styles.sparks, sparks]} pointerEvents="none">
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          <Circle cx="50" cy="50" r={SPARK_RADIUS} fill="none" stroke={colors.primary} strokeWidth={8} strokeLinecap="round" strokeDasharray={[0.1, SPARK_GAP - 0.1]} />
        </Svg>
      </Animated.View>
      <Animated.View style={heart}>
        <Heart size={dp(20)} color={voted ? colors.primary : colors.text} fill={voted ? colors.primary : 'none'} strokeWidth={1.75} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: dp(44), height: dp(44), borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  // Wider than the button, so the sparks leave it.
  sparks: { position: 'absolute', width: dp(68), height: dp(68), left: -dp(12), top: -dp(12) },
});
