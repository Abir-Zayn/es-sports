import Minus from 'lucide-react-native/icons/minus';
import Plus from 'lucide-react-native/icons/plus';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppIconTile, Text } from '@/components/ui';
import { useTypedNumber } from '@/lib/use-typed-number';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { RowIcon, type Icon } from './settings-card';

type Props = {
  label: string; icon: Icon; value: number; min: number; max: number;
  /** Plural noun after the number for screen readers, e.g. "overs". */
  unit: string;
  onChange: (value: number) => void;
};

/** A settings row for a whole number: step it, or tap the number and type any value. The range shows while typing. */
export function NumberStepperRow({ label, icon, value, min, max, unit, onChange }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { typing, step, inputRef, inputProps } = useTypedNumber({ value, min, max, onChange });

  return <View style={styles.row}>
    <RowIcon icon={icon} />
    <View style={styles.titles}>
      <Text>{label}</Text>
      {typing ? <Text variant="caption" muted>{`${min} to ${max}`}</Text> : null}
    </View>
    <View style={styles.track}>
      <AppIconTile icon={Minus} backgroundColor={colors.surface} iconColor={value > min ? colors.text : colors.outline} size={sizes.iconButton}
        accessibilityLabel={`Fewer ${unit}`} onPress={value > min ? () => step(value - 1) : undefined} />
      <TextInput ref={inputRef} {...inputProps} textAlign="center" selectionColor={colors.primary}
        accessibilityLabel={`${label}, ${value} ${unit}`} accessibilityHint={`Type a number from ${min} to ${max}`}
        style={[styles.value, typing && styles.valueTyping]} />
      <AppIconTile icon={Plus} backgroundColor={colors.surface} iconColor={value < max ? colors.text : colors.outline} size={sizes.iconButton}
        accessibilityLabel={`More ${unit}`} onPress={value < max ? () => step(value + 1) : undefined} />
    </View>
  </View>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  row: { minHeight: dp(64), paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titles: { flex: 1, minWidth: 0 },
  track: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
  value: { ...typography.headlineMd, minWidth: dp(44), minHeight: dp(40), paddingVertical: 0, paddingHorizontal: spacing.xs, textAlign: 'center',
    // The underline says the number can be typed.
    textDecorationLine: 'underline', textDecorationColor: colors.outline, color: colors.text, fontVariant: ['tabular-nums'] },
  valueTyping: { color: colors.link },
});
