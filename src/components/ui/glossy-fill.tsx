import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Rect, Stop } from 'react-native-svg';

import { avatarGradients, type TeamTone } from '@/theme';

/** Fills its parent with one of the four team colours and a soft shine at the top. The parent rounds the corners. */
export const GlossyFill = memo(function GlossyFill({ tone }: { tone: TeamTone }) {
  const [light, base, deep] = avatarGradients[tone];
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none" pointerEvents="none">
      <Defs>
        <LinearGradient id={`fill-${tone}`} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.5" stopColor={base} />
          <Stop offset="1" stopColor={deep} />
        </LinearGradient>
        <LinearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.6" />
          <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.04" />
        </LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#fill-${tone})`} />
      <Ellipse cx="50" cy="24" rx="39" ry="21" fill="url(#shine)" />
    </Svg>
  );
});
