import Minus from 'lucide-react-native/icons/minus';
import Plus from 'lucide-react-native/icons/plus';
import { useEffect, useRef, useState, type ComponentRef, type ComponentType } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { AppIconTile, Text } from '@/components/ui';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
type Props = {
  label: string; icon: Icon; value: number; min: number; max: number;
  /** Plural noun after the number, e.g. "overs". */
  unit: string;
  /** One-tap picks; the stepper reaches every other value in range. */
  presets: readonly number[];
  /** Short name of a well-known value, e.g. "T20": shown on its chip and under the label. */
  describe?: (value: number) => string | undefined;
  /** Gap between allowed values; the stepper moves by it. Default 1. */
  step?: number;
  /** @deprecated The number is always typeable; kept so existing callers compile. */
  editable?: boolean;
  onChange: (value: number) => void;
};

/** A number chosen inline: tap a common value, or step to any other. No list to scroll through. */
export function NumberChoiceField({ label, icon: Icon, value, min, max, unit, presets, describe, step = 1, onChange }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const tag = describe?.(value);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  // External changes (e.g. Total Groups -> Total Teams) must reach the field while it is not being typed in.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (!focused) setText(String(value)); }, [value, focused]);
  const snap = (next: number) => {
    const clamped = Math.min(max, Math.max(min, next));
    return Math.min(max, Math.max(min, min + Math.round((clamped - min) / step) * step));
  };
  const set = (next: number) => {
    const clamped = snap(next);
    inputRef.current?.blur();
    setFocused(false);
    setText(String(clamped));
    onChange(clamped);
  };
  const change = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits === '') { setText(''); return; }
    const parsed = Number.parseInt(digits, 10);
    if (parsed > max) {
      const capped = snap(max);
      setText(String(capped));
      if (capped !== value) onChange(capped);
      return;
    }
    setText(digits);
    // Saved on every valid keystroke so Save/Publish works without blurring first.
    if (parsed >= min && (parsed - min) % step === 0 && parsed !== value) onChange(parsed);
  };
  const commit = () => {
    setFocused(false);
    const parsed = Number.parseInt(text, 10);
    if (text.trim() === '' || Number.isNaN(parsed)) { setText(String(value)); return; }
    const next = snap(parsed);
    setText(String(next));
    if (next !== value) onChange(next);
  };
  return <View style={styles.field}>
    <View style={styles.header}>
      <Icon size={dp(20)} color={colors.textMuted} strokeWidth={1.6} />
      <View style={styles.titles}>
        <Text>{label}</Text>
        <Text variant="caption" muted>{tag ? `${tag} format` : step > 1 ? `${min} to ${max}, in steps of ${step}` : `Any number from ${min} to ${max}`}</Text>
      </View>
      <AppIconTile icon={Minus} size={sizes.iconButton} accessibilityLabel={`Fewer ${unit}`} onPress={value > min ? () => set(value - step) : undefined} />
      <TextInput ref={inputRef} value={text} onChangeText={change} keyboardType="number-pad" returnKeyType="done" selectTextOnFocus
        autoComplete="off" textContentType="none" importantForAutofill="no" autoCorrect={false}
        maxLength={String(max).length} textAlign="center" selectionColor={colors.primary}
        accessibilityLabel={`${label}, ${value} ${unit}`}
        accessibilityHint={step > 1 ? `Type a number from ${min} to ${max} in steps of ${step}` : `Type a number from ${min} to ${max}`}
        onFocus={() => setFocused(true)} onBlur={commit} onSubmitEditing={commit}
        style={[styles.value, styles.input]} />
      <AppIconTile icon={Plus} size={sizes.iconButton} accessibilityLabel={`More ${unit}`} onPress={value < max ? () => set(value + step) : undefined} />
    </View>
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={`Common ${unit}`}>
      {presets.map((preset) => {
        const on = preset === value;
        return <Pressable key={preset} accessibilityRole="radio" accessibilityLabel={`${preset} ${unit}`} accessibilityState={{ checked: on }}
          onPress={() => set(preset)} style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}>
          <Text style={[styles.chipText, on && styles.chipTextOn]}>{describe?.(preset) ?? String(preset)}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  field: { padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titles: { flex: 1, minWidth: 0, gap: spacing.xs / 2 },
  value: { ...typography.headlineMd, minWidth: dp(36), textAlign: 'center', fontVariant: ['tabular-nums'] },
  input: { minHeight: dp(40), paddingHorizontal: spacing.xs, borderRadius: radius.sm, minWidth: dp(48), color: colors.text },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginLeft: dp(32) },
  chip: { minHeight: dp(40), minWidth: dp(48), paddingHorizontal: spacing.md, justifyContent: 'center', alignItems: 'center',
    borderRadius: radius.pill, backgroundColor: colors.surfaceRaised, borderWidth: 1.5, borderColor: 'transparent' },
  chipOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  chipText: { ...typography.labelSm, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  chipTextOn: { color: colors.link },
  pressed: { opacity: 0.7 },
});
