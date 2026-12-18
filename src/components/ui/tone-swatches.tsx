import Check from 'lucide-react-native/icons/check';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTranslation } from '@/i18n';
import { teamTones } from '@/lib/avatar-tone';
import { dp, radius, useThemedStyles, type Palette, type TeamTone } from '@/theme';

import { GlossyFill } from './glossy-fill';

type Props = {
  selected: TeamTone;
  onSelect: (tone: TeamTone) => void;
  /** Names the group for screen readers, e.g. "Team A colour". */
  accessibilityLabel: string;
  disabled?: boolean;
};

const NAMES = { green: 'common.tone.green', red: 'common.tone.red', blue: 'common.tone.blue', yellow: 'common.tone.yellow' } as const;

const SELECT_MS = 200;

/** The four team colours as a row of glossy dots, used in place of a picture. */
export function ToneSwatches({ selected, onSelect, accessibilityLabel, disabled = false }: Props) {
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  return (
    <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {teamTones.map((tone) => (
        <Swatch key={tone} tone={tone} on={tone === selected} disabled={disabled} onPress={() => onSelect(tone)}
          label={`${accessibilityLabel}: ${t(NAMES[tone])}`} />
      ))}
    </View>
  );
}

type SwatchProps = { tone: TeamTone; on: boolean; disabled: boolean; label: string; onPress: () => void };

/** One dot. Its ring grows in and its tick fades in when it is picked. */
function Swatch({ tone, on, disabled, label, onPress }: SwatchProps) {
  const s = useThemedStyles(styles);
  const picked = useSharedValue(on ? 1 : 0);
  useEffect(() => { picked.set(withTiming(on ? 1 : 0, { duration: SELECT_MS })); }, [on, picked]);
  const ring = useAnimatedStyle(() => ({ opacity: picked.get(), transform: [{ scale: 0.6 + 0.4 * picked.get() }] }));
  const tick = useAnimatedStyle(() => ({ opacity: picked.get() }));
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ selected: on, checked: on, disabled }}
      disabled={disabled} hitSlop={{ top: dp(4), bottom: dp(4) }} onPress={onPress} style={({ pressed }) => [s.target, pressed && s.pressed]}>
      <Animated.View style={[s.ring, ring]} />
      <View style={s.dot}>
        <GlossyFill tone={tone} />
        <Animated.View style={tick}><Check size={dp(10)} color="#FFFFFF" strokeWidth={4} /></Animated.View>
      </View>
    </Pressable>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  row: { flexDirection: 'row' },
  // Narrow so the dots sit close together; the hit slop keeps it 48 tall.
  target: { width: dp(26), height: dp(40), alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.92 }] },
  ring: { position: 'absolute', width: dp(24), height: dp(24), borderRadius: radius.pill, borderWidth: 2, borderColor: c.text },
  dot: { width: dp(16), height: dp(16), borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
});
