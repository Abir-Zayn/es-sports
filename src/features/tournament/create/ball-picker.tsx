import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { Text } from '@/components/ui';
import { dp, radius, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import type { TournamentDraft } from './draft';

type Ball = TournamentDraft['ball'];

/** The colours of the real balls, so they are the same in both themes. */
const BALLS = [
  { id: 'Tennis', fill: '#CFE04A', seam: '#FFFFFF' },
  { id: 'Leather', fill: '#A8231C', seam: '#F3D9C0' },
] satisfies { id: Ball; fill: string; seam: string }[];

function BallArt({ id, fill, seam }: (typeof BALLS)[number]) {
  return <Svg width={dp(36)} height={dp(36)} viewBox="0 0 36 36" fill="none">
    <Circle cx="18" cy="18" r="17" fill={fill} />
    {id === 'Tennis'
      ? <Path d="M6 6.5c7 6 7 17 0 23M30 6.5c-7 6-7 17 0 23" stroke={seam} strokeWidth={2.4} />
      : <>
        <Path d="M18 1.5v33" stroke={seam} strokeWidth={1.6} />
        <Path d="M14 4v28M22 4v28" stroke={seam} strokeWidth={1.6} strokeDasharray="2 2.6" />
      </>}
  </Svg>;
}

/** The match ball, chosen by its picture. */
export function BallPicker({ value, onChange }: { value: Ball; onChange: (ball: Ball) => void }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Ball">
    {BALLS.map((ball) => {
      const on = ball.id === value;
      return <Pressable key={ball.id} accessibilityRole="radio" accessibilityLabel={`${ball.id} ball`} accessibilityState={{ checked: on }}
        onPress={() => onChange(ball.id)} style={({ pressed }) => [styles.option, on && styles.on, pressed && styles.pressed]}>
        <BallArt {...ball} />
        <Text style={[styles.label, on && styles.labelOn]}>{ball.id}</Text>
      </Pressable>;
    })}
  </View>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md, padding: spacing.md },
  option: { flex: 1, minHeight: dp(60), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised, borderWidth: 2, borderColor: 'transparent' },
  on: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  pressed: { transform: [{ scale: 0.97 }] },
  label: { flex: 1, ...typography.bodyMd },
  labelOn: { color: colors.link },
});
