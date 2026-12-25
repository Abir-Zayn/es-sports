import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { dp, radius, shadows } from '@/theme';

import { BatBallArt } from './bat-ball-art';
import { BOARD } from './board-colors';

/** The night ground, with light spilling from the ball. */
function BoardGround() {
  return (
    <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
      <Defs>
        <LinearGradient id="hall-night" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={BOARD.top} />
          <Stop offset="1" stopColor={BOARD.bottom} />
        </LinearGradient>
        <RadialGradient id="hall-light" cx="78" cy="30" r="60" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={BOARD.glow} stopOpacity={0.3} />
          <Stop offset="1" stopColor={BOARD.glow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill="url(#hall-night)" />
      <Rect width="100" height="100" fill="url(#hall-light)" />
    </Svg>
  );
}

/** The panel the awards are written on. The bat and ball stay put while the slides pass over them. */
export function HonoursBoard({ children }: { children: ReactNode }) {
  return (
    <View style={styles.shadow}>
      <View style={styles.board}>
        <BoardGround />
        <View style={styles.art}><BatBallArt /></View>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { borderRadius: radius.xl, backgroundColor: BOARD.bottom, ...shadows.card },
  board: { borderRadius: radius.xl, borderWidth: 1, borderColor: BOARD.edge, overflow: 'hidden' },
  art: { position: 'absolute', top: 0, right: 0, height: dp(156), width: '58%' },
});
