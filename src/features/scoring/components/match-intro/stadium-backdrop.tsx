import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

import { avatarGradients, type TeamTone } from '@/theme';

type Props = {
  toneA: TeamTone;
  toneB: TeamTone;
};

// Static crowd light positions along the stadium stands (percentage coordinates in a 400x760 viewBox).
const CROWD_LIGHTS: readonly { x: number; y: number; r: number; o: number }[] = [
  { x: 26, y: 618, r: 1.3, o: 0.45 }, { x: 48, y: 632, r: 1.1, o: 0.35 }, { x: 72, y: 626, r: 1.4, o: 0.5 },
  { x: 96, y: 638, r: 1.1, o: 0.35 }, { x: 118, y: 632, r: 1.2, o: 0.4 }, { x: 145, y: 642, r: 1.3, o: 0.45 },
  { x: 172, y: 636, r: 1.1, o: 0.35 }, { x: 200, y: 640, r: 1.4, o: 0.5 }, { x: 228, y: 636, r: 1.1, o: 0.35 },
  { x: 255, y: 642, r: 1.3, o: 0.45 }, { x: 282, y: 632, r: 1.2, o: 0.4 }, { x: 304, y: 638, r: 1.1, o: 0.35 },
  { x: 328, y: 626, r: 1.4, o: 0.5 }, { x: 352, y: 632, r: 1.1, o: 0.35 }, { x: 374, y: 618, r: 1.3, o: 0.45 },
  { x: 60, y: 650, r: 1.0, o: 0.3 }, { x: 132, y: 654, r: 1.1, o: 0.35 }, { x: 200, y: 656, r: 1.0, o: 0.3 },
  { x: 268, y: 654, r: 1.1, o: 0.35 }, { x: 340, y: 650, r: 1.0, o: 0.3 },
];

/**
 * Full-bleed stadium night sky, sweeping team-coloured neon energy arcs, floodlight banks with
 * volumetric beams, and an illuminated green cricket turf in perspective.
 */
export const StadiumBackdrop = memo(function StadiumBackdrop({ toneA, toneB }: Props) {
  const [lightA, baseA] = avatarGradients[toneA];
  const [lightB, baseB] = avatarGradients[toneB];
  const reduceMotion = useReducedMotion();
  const beamPulse = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      beamPulse.value = 1;
      return;
    }
    beamPulse.value = withRepeat(
      withSequence(
        withTiming(0.76, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
  }, [beamPulse, reduceMotion]);

  const beamStyle = useAnimatedStyle(() => ({ opacity: beamPulse.value }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* Base night sky, neon team energy ribbons, stadium bowl & illuminated turf */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 400 760" preserveAspectRatio="xMidYMax slice">
        <Defs>
          <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#050B18" />
            <Stop offset="0.48" stopColor="#0B1830" />
            <Stop offset="0.72" stopColor="#1B2A48" />
            <Stop offset="0.80" stopColor="#3D3143" />
            <Stop offset="1" stopColor="#07130B" />
          </LinearGradient>

          <RadialGradient id="horizonGlow" cx="50%" cy="77%" rx="55%" ry="12%">
            <Stop offset="0" stopColor="#FF9E70" stopOpacity="0.34" />
            <Stop offset="0.55" stopColor="#7C5266" stopOpacity="0.16" />
            <Stop offset="1" stopColor="#0B1830" stopOpacity="0" />
          </RadialGradient>

          <LinearGradient id="arcA" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={lightA} stopOpacity="0.95" />
            <Stop offset="0.55" stopColor={baseA} stopOpacity="0.55" />
            <Stop offset="1" stopColor={baseA} stopOpacity="0" />
          </LinearGradient>

          <LinearGradient id="arcB" x1="1" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lightB} stopOpacity="0.95" />
            <Stop offset="0.55" stopColor={baseB} stopOpacity="0.55" />
            <Stop offset="1" stopColor={baseB} stopOpacity="0" />
          </LinearGradient>

          <LinearGradient id="lowerArcA" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={lightA} stopOpacity="0.9" />
            <Stop offset="1" stopColor={baseA} stopOpacity="0.2" />
          </LinearGradient>

          <LinearGradient id="lowerArcB" x1="1" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={lightB} stopOpacity="0.9" />
            <Stop offset="1" stopColor={baseB} stopOpacity="0.2" />
          </LinearGradient>

          <RadialGradient id="turf" cx="50%" cy="18%" rx="62%" ry="85%">
            <Stop offset="0" stopColor="#7AD643" />
            <Stop offset="0.45" stopColor="#3B8E24" />
            <Stop offset="0.85" stopColor="#1A5416" />
            <Stop offset="1" stopColor="#0E300D" />
          </RadialGradient>

          <LinearGradient id="pitchStrip" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#E6D2A2" stopOpacity="0.9" />
            <Stop offset="1" stopColor="#B89B62" stopOpacity="0.95" />
          </LinearGradient>

          <LinearGradient id="standDark" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#070D19" />
            <Stop offset="0.5" stopColor="#161D2C" />
            <Stop offset="1" stopColor="#0B111C" />
          </LinearGradient>
        </Defs>

        {/* Night sky + twilight horizon glow */}
        <Rect width="400" height="760" fill="url(#sky)" />
        <Rect width="400" height="760" fill="url(#horizonGlow)" />

        {/* Top sweeping energy arcs behind Team A (left) and Team B (right) */}
        <Path d="M -20 30 Q 100 10 175 110 Q 95 62 -20 95 Z" fill="url(#arcA)" opacity="0.65" />
        <Path d="M -20 110 Q 65 220 175 265 Q 50 245 -20 225 Z" fill="url(#arcA)" opacity="0.4" />
        <Path d="M 420 30 Q 300 10 225 110 Q 305 62 420 95 Z" fill="url(#arcB)" opacity="0.65" />
        <Path d="M 420 110 Q 335 220 225 265 Q 350 245 420 225 Z" fill="url(#arcB)" opacity="0.4" />

        {/* Lower sweeping corner energy ribbons leading into the stadium rim */}
        <Path d="M -10 430 Q 28 530 110 595 L 55 605 Q 0 555 -10 500 Z" fill="url(#lowerArcA)" opacity="0.85" />
        <Path d="M 410 430 Q 372 530 290 595 L 345 605 Q 400 555 410 500 Z" fill="url(#lowerArcB)" opacity="0.85" />

        {/* Stadium bowl silhouette (curved upper canopy & lower stands) */}
        <Path d="M -10 568 Q 200 632 410 568 L 410 690 L -10 690 Z" fill="url(#standDark)" />
        {/* Upper rim structural band */}
        <Path d="M -10 578 Q 200 640 410 578" stroke="#2D3B56" strokeWidth="2.5" fill="none" opacity="0.8" />
        {/* Mid-tier seating fascia */}
        <Path d="M -10 618 Q 200 672 410 618" stroke="#3B4B69" strokeWidth="1.5" fill="none" opacity="0.65" />
        {/* Subtle warm crowd highlights */}
        <G>
          {CROWD_LIGHTS.map((dot, idx) => (
            <Circle key={idx} cx={dot.x} cy={dot.y} r={dot.r} fill="#FFD39A" opacity={dot.o} />
          ))}
        </G>

        {/* Illuminated green cricket ground in perspective */}
        <Path d="M -10 668 Q 200 644 410 668 L 410 760 L -10 760 Z" fill="url(#turf)" />
        {/* Mown grass perspective stripes */}
        <Polygon points="200,655 120,760 155,760" fill="#FFFFFF" opacity="0.06" />
        <Polygon points="200,655 245,760 280,760" fill="#FFFFFF" opacity="0.06" />
        <Polygon points="200,655 30,760 72,760" fill="#FFFFFF" opacity="0.05" />
        <Polygon points="200,655 328,760 370,760" fill="#FFFFFF" opacity="0.05" />

        {/* Curved white boundary rope */}
        <Path d="M 18 700 Q 200 664 382 700" stroke="#E9F7DF" strokeWidth="1.6" fill="none" opacity="0.6" />
        {/* 30-yard inner circle */}
        <Ellipse cx="200" cy="722" rx="92" ry="26" stroke="#E9F7DF" strokeWidth="1.1" strokeDasharray="4 4" fill="none" opacity="0.38" />

        {/* Central cricket pitch strip */}
        <Polygon points="191,688 209,688 218,756 182,756" fill="url(#pitchStrip)" />
        {/* Crease markings */}
        <Line x1="187" y1="696" x2="213" y2="696" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.85" />
        <Line x1="179" y1="742" x2="221" y2="742" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.9" />
      </Svg>

      {/* Animated volumetric stadium floodlight beams & light banks */}
      <Animated.View style={[StyleSheet.absoluteFill, beamStyle]}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 400 760" preserveAspectRatio="xMidYMax slice">
          <Defs>
            <LinearGradient id="beamLeft" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.52" />
              <Stop offset="0.4" stopColor={lightA} stopOpacity="0.18" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </LinearGradient>
            <LinearGradient id="beamRight" x1="1" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.52" />
              <Stop offset="0.4" stopColor={lightB} stopOpacity="0.18" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </LinearGradient>
            <RadialGradient id="flare" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity="1" />
              <Stop offset="0.35" stopColor="#E6F4FF" stopOpacity="0.65" />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
            </RadialGradient>
          </Defs>

          {/* Left stadium floodlight volumetric beams */}
          <Polygon points="14,572 195,695 120,735 0,600" fill="url(#beamLeft)" />
          <Polygon points="56,586 245,685 185,720 42,605" fill="url(#beamLeft)" opacity="0.7" />
          {/* Right stadium floodlight volumetric beams */}
          <Polygon points="386,572 205,695 280,735 400,600" fill="url(#beamRight)" />
          <Polygon points="344,586 155,685 215,720 358,605" fill="url(#beamRight)" opacity="0.7" />

          {/* Glowing floodlight lamp clusters along left & right roof */}
          {[
            { x: 18, y: 575, r: 16 },
            { x: 46, y: 584, r: 13 },
            { x: 76, y: 593, r: 10 },
            { x: 382, y: 575, r: 16 },
            { x: 354, y: 584, r: 13 },
            { x: 324, y: 593, r: 10 },
          ].map((lamp, idx) => (
            <G key={idx}>
              <Circle cx={lamp.x} cy={lamp.y} r={lamp.r} fill="url(#flare)" />
              <Circle cx={lamp.x} cy={lamp.y} r={lamp.r * 0.24} fill="#FFFFFF" />
            </G>
          ))}
        </Svg>
      </Animated.View>
    </View>
  );
});
