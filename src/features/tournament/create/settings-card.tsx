import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import X from 'lucide-react-native/icons/x';
import { useState, type ComponentType, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIconTile, SlideUpModal, Text } from '@/components/ui';
import { dp, radius, shadows, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

export type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

export function SettingsCard({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.card}>{children}</View>;
}

/** The muted icon that starts a row. */
export function RowIcon({ icon: Icon }: { icon: Icon }) {
  const { colors } = useTheme();
  return <Icon size={dp(20)} color={colors.textMuted} strokeWidth={1.6} />;
}

export function CardDivider() {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.divider} />;
}

/** A tappable row in a SettingsCard: icon, label, then the current value or a muted placeholder. */
export function FieldRow({ label, icon, value, placeholder = '', onPress }: {
  label: string; icon: Icon; value: string; placeholder?: string; onPress: () => void;
}) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${value}`} accessibilityHint="Opens choices"
    onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <RowIcon icon={icon} />
    <Text style={styles.label}>{label}</Text>
    <Text muted={!value} style={styles.value}>{value || placeholder}</Text>
    <ChevronDown size={sizes.iconSmall} color={colors.textMuted} />
  </Pressable>;
}

export function SelectionField<T extends string | number>({ label, icon, value, options, placeholder, onChange }: {
  label: string; icon: Icon; value: T;
  options: readonly { value: T; label: string; detail?: string }[]; onChange: (value: T) => void;
  /** Shown muted when no option matches value, e.g. "Select district". */
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const selected = options.find((option) => option.value === value)?.label ?? '';
  return <>
    <FieldRow label={label} icon={icon} value={selected} placeholder={placeholder} onPress={() => setOpen(true)} />
    <SlideUpModal visible={open} onClose={() => setOpen(false)}>
      <View style={styles.overlay}>
        <SafeAreaView edges={['bottom']} style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.sheetHeader}><Text variant="heading" accessibilityRole="header">{label}</Text>
            <AppIconTile icon={X} size={sizes.iconButton} accessibilityLabel={`Close ${label.toLowerCase()} choices`} onPress={() => setOpen(false)} />
          </View>
          <ScrollView accessibilityRole="radiogroup" accessibilityLabel={label}>
            {options.map((option) => <Pressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label}
              accessibilityState={{ checked: value === option.value }} onPress={() => { onChange(option.value); setOpen(false); }}
              style={({ pressed }) => [styles.option, value === option.value && styles.selected, pressed && styles.pressed]}>
              <View style={styles.optionCopy}><Text>{option.label}</Text>{option.detail ? <Text variant="caption" muted>{option.detail}</Text> : null}</View>
              {value === option.value ? <Check size={dp(20)} color={colors.link} /> : <View style={styles.unselected} />}
            </Pressable>)}
          </ScrollView>
        </SafeAreaView>
      </View>
    </SlideUpModal>
  </>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  card: { borderRadius: radius.lg, backgroundColor: colors.surface, ...shadows.card },
  row: { minHeight: dp(64), paddingHorizontal: spacing.lg, paddingVertical: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  label: { flexGrow: 1 }, value: { flexShrink: 1, textAlign: 'right', maxWidth: '53%', ...typography.bodyMd },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginHorizontal: spacing.lg },
  pressed: { transform: [{ scale: 0.95 }] }, overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, maxHeight: '80%' },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: spacing.lg },
  option: { minHeight: dp(64), padding: sizes.cardPaddingTight, marginBottom: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised, borderWidth: 2, borderColor: 'transparent' },
  optionCopy: { flex: 1, gap: spacing.xs }, selected: { backgroundColor: colors.primarySoft, borderColor: colors.primary }, unselected: { width: dp(20), height: dp(20) },
});
