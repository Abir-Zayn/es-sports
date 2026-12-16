import Minus from 'lucide-react-native/icons/minus';
import Plus from 'lucide-react-native/icons/plus';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { AppIconTile, Text } from '@/components/ui';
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
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Null while the number is not being typed, so outside changes (groups moving the team count) show at once.
  const [text, setText] = useState<string | null>(null);
  const typing = text !== null;

  const type = (raw: string) => {
    const digits = raw.replace(/\D/g, '');
    const capped = digits === '' ? '' : String(Math.min(max, Number(digits)));
    setText(capped);
    // Saved on every valid keystroke, so Save and Publish work without leaving the field first.
    if (capped !== '' && Number(capped) >= min && Number(capped) !== value) onChange(Number(capped));
  };
  const commit = () => {
    const next = text ? Math.max(min, Number(text)) : value;
    setText(null);
    if (next !== value) onChange(next);
  };
  const step = (next: number) => {
    inputRef.current?.blur();
    setText(null);
    onChange(next);
  };

  return <View style={styles.row}>
    <RowIcon icon={icon} />
    <View style={styles.titles}>
      <Text>{label}</Text>
      {typing ? <Text variant="caption" muted>{`${min} to ${max}`}</Text> : null}
    </View>
    <View style={styles.track}>
      <AppIconTile icon={Minus} backgroundColor={colors.surface} iconColor={value > min ? colors.text : colors.outline} size={sizes.iconButton}
        accessibilityLabel={`Fewer ${unit}`} onPress={value > min ? () => step(value - 1) : undefined} />
      <TextInput ref={inputRef} value={text ?? String(value)} onChangeText={type} keyboardType="number-pad" returnKeyType="done" selectTextOnFocus
        autoComplete="off" textContentType="none" importantForAutofill="no" autoCorrect={false}
        maxLength={String(max).length} textAlign="center" selectionColor={colors.primary}
        accessibilityLabel={`${label}, ${value} ${unit}`} accessibilityHint={`Type a number from ${min} to ${max}`}
        onFocus={() => setText(String(value))} onBlur={commit} onSubmitEditing={commit}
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
