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
  /** `row` is a line in a card. `tile` stacks the label over the number, for half a screen. `hero` is a tile with the largest number. */
  layout?: 'row' | 'tile' | 'hero';
  onChange: (value: number) => void;
};

/** A settings row for a whole number: step it, or tap the number and type any value. The range shows while typing. */
export function NumberStepperRow({ label, icon, value, min, max, unit, layout = 'row', onChange }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const { typing, step, inputRef, inputProps } = useTypedNumber({ value, min, max, onChange });
  const stacked = layout !== 'row';
  const button = { backgroundColor: stacked ? colors.surfaceRaised : colors.surface, size: stacked ? dp(48) : sizes.iconButton };

  return <View style={stacked ? styles.stack : styles.row}>
    <View style={[styles.head, stacked ? styles.headStacked : styles.headRow]}>
      <RowIcon icon={icon} />
      <View style={styles.titles}>
        <Text numberOfLines={stacked ? 1 : undefined}>{label}</Text>
        {typing && !stacked ? <Text variant="caption" muted>{`${min} to ${max}`}</Text> : null}
      </View>
      {typing && stacked ? <Text variant="caption" muted>{`${min} to ${max}`}</Text> : null}
    </View>
    <View style={stacked ? styles.spread : styles.track}>
      <AppIconTile icon={Minus} {...button} iconColor={value > min ? colors.text : colors.outline}
        accessibilityLabel={`Fewer ${unit}`} onPress={value > min ? () => step(value - 1) : undefined} />
      <TextInput ref={inputRef} {...inputProps} textAlign="center" selectionColor={colors.primary}
        accessibilityLabel={`${label}, ${value} ${unit}`} accessibilityHint={`Type a number from ${min} to ${max}`}
        style={[styles.value, stacked && styles.valueTile, layout === 'hero' && styles.valueHero, typing && styles.valueTyping]} />
      <AppIconTile icon={Plus} {...button} iconColor={value < max ? colors.text : colors.outline}
        accessibilityLabel={`More ${unit}`} onPress={value < max ? () => step(value + 1) : undefined} />
    </View>
  </View>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  row: { minHeight: dp(64), paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headStacked: { paddingHorizontal: spacing.xs },
  headRow: { flex: 1, gap: spacing.md },
  // A narrow side inset leaves two large digits room between full-size buttons on half a screen.
  stack: { paddingVertical: spacing.md, paddingHorizontal: spacing.sm, gap: spacing.md },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titles: { flex: 1, minWidth: 0 },
  track: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
  value: { ...typography.headlineMd, minWidth: dp(44), minHeight: dp(40), paddingVertical: 0, paddingHorizontal: spacing.xs, textAlign: 'center',
    // The underline says the number can be typed.
    textDecorationLine: 'underline', textDecorationColor: colors.outline, color: colors.text, fontVariant: ['tabular-nums'] },
  // Line heights are left to the font: a fixed one clips large digits inside an Android input.
  valueTile: { ...typography.numeralStat, lineHeight: undefined, flex: 1, minWidth: 0, minHeight: dp(48), paddingHorizontal: 0 },
  valueHero: { ...typography.displayLg, lineHeight: undefined, minHeight: dp(64) },
  valueTyping: { color: colors.link },
});
