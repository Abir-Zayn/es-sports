import { useState, type ComponentType } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/ui';
import { dp, radius, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

type Props = {
  label: string;
  icon: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  /** Minutes after midnight (0..1439). */
  value: number;
  onChange: (minutes: number) => void;
};

const digitsOf = (raw: string) => raw.replace(/\D/g, '');

/** A settings row where the time is typed: hour (1-12), minutes (0-59) and AM or PM. */
export function TimeInputRow({ label, icon: Icon, value, onChange }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const safe = Number.isFinite(value) ? Math.min(1439, Math.max(0, Math.round(value))) : 0;
  const pm = safe >= 12 * 60;
  const hour12 = Math.floor(safe / 60) % 12 || 12;
  const minute = safe % 60;
  // What is typed while a box is focused; null shows the saved value.
  const [hourText, setHourText] = useState<string | null>(null);
  const [minuteText, setMinuteText] = useState<string | null>(null);
  const commit = (h12: number, m: number, isPm: boolean) => onChange(((h12 % 12) + (isPm ? 12 : 0)) * 60 + m);

  const editHour = (raw: string) => {
    const d = digitsOf(raw).slice(0, 2);
    if (d !== '' && (Number(d) > 12 || (d.length === 2 && Number(d) < 1))) return;
    setHourText(d);
    if (d !== '' && Number(d) >= 1) commit(Number(d), minute, pm);
  };
  const editMinute = (raw: string) => {
    const d = digitsOf(raw).slice(0, 2);
    if (d !== '' && Number(d) > 59) return;
    setMinuteText(d);
    if (d !== '') commit(hour12, Number(d), pm);
  };
  const box = (name: string, text: string | null, shown: string, edit: (raw: string) => void, done: () => void) => (
    <TextInput accessibilityLabel={`${label} ${name}`} value={text ?? shown} onChangeText={edit} onBlur={done}
      keyboardType="number-pad" maxLength={2} selectTextOnFocus style={styles.input} placeholderTextColor={colors.textMuted} />
  );

  return (
    <View style={styles.row}>
      <Icon size={dp(20)} color={colors.textMuted} strokeWidth={1.6} />
      <Text style={styles.label}>{label}</Text>
      {box('hour', hourText, String(hour12), editHour, () => setHourText(null))}
      <Text muted>:</Text>
      {box('minutes', minuteText, String(minute).padStart(2, '0'), editMinute, () => setMinuteText(null))}
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${pm ? 'PM' : 'AM'}. Switch to ${pm ? 'AM' : 'PM'}`}
        onPress={() => commit(hour12, minute, !pm)} style={styles.period}>
        <Text style={styles.periodText}>{pm ? 'PM' : 'AM'}</Text>
      </Pressable>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    row: { minHeight: dp(68), paddingHorizontal: spacing.lg, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    label: { flex: 1 },
    input: { ...typography.bodyMd, minWidth: dp(48), textAlign: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: radius.md,
      backgroundColor: colors.surfaceRaised, color: colors.text, fontVariant: ['tabular-nums'] },
    period: { minWidth: dp(52), alignItems: 'center', paddingVertical: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
    periodText: { ...typography.labelMd, color: colors.primary },
  });
