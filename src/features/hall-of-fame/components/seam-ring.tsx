import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

const STITCHES = 44;
const RADIUS = 46;
const STEP = (2 * Math.PI * RADIUS) / STITCHES;

type Props = { size: number; color: string; /** An empty place: the ring without its solid line. */ open?: boolean; children: ReactNode };

/** A portrait framed like the seam of a cricket ball: a line with a ring of stitches around it. */
export function SeamRing({ size, color, open = false, children }: Props) {
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" pointerEvents="none">
        <Circle cx="50" cy="50" r={RADIUS} fill="none" stroke={color} strokeWidth={5} strokeDasharray={[STEP * 0.28, STEP * 0.72]} strokeOpacity={open ? 0.45 : 0.9} />
        {open ? null : <Circle cx="50" cy="50" r="41" fill="none" stroke={color} strokeWidth={1.6} />}
      </Svg>
      {children}
    </View>
  );
}

/** How much of the ring its picture fills. */
export const RING_INSET = 0.76;

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } });
