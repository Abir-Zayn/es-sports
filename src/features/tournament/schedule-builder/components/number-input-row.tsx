import { useState, type ComponentType } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui';
import { dp, radius, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

type Props = {
  label: string;
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  value: number;
  max: number;
  onChange: (value: number) => void;
};

/** A settings row with a number typed on the right (1 to `max`). Empty while typing; back to 1 when left empty. */
export function NumberInputRow({ label, icon: Icon, value, max, onChange }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [text, setText] = useState<string | null>(null);
  const edit = (raw: string) => {
    const digits = raw.replace(/\D/g, '').replace(/^0+/, '');
    if (digits !== '' && Number(digits) > max) return; // no more than max
    setText(digits);
    if (digits !== '') onChange(Number(digits));
  };
  return (
    <View style={styles.row}>
      <Icon size={dp(20)} color={colors.textMuted} strokeWidth={1.6} />
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={text ?? String(value)}
        onChangeText={edit}
        onBlur={() => { if (text === '') onChange(1); setText(null); }}
        keyboardType="number-pad"
        maxLength={String(max).length}
        selectTextOnFocus
        placeholder="1"
        placeholderTextColor={colors.textMuted}
        style={styles.input}
      />
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    row: { minHeight: dp(68), paddingHorizontal: spacing.lg, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    label: { flex: 1 },
    input: { ...typography.bodyMd, minWidth: dp(64), textAlign: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md,
      backgroundColor: colors.surfaceRaised, color: colors.text, fontVariant: ['tabular-nums'] },
  });
