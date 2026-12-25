import Check from 'lucide-react-native/icons/check';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { dp, radius, spacing, useTheme, useThemedStyles, type Palette } from '@/theme';

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** The label. May contain inline links. */
  children: ReactNode;
  /** Plain-text label for screen readers, since `children` may be rich. */
  accessibilityLabel: string;
  error?: string;
};

export function Checkbox({ checked, onChange, children, accessibilityLabel, error }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        style={styles.row}
      >
        <View style={[styles.box, checked && styles.boxChecked, !!error && !checked && styles.boxInvalid]}>
          {checked ? <Check size={dp(16)} color={colors.primaryText} strokeWidth={3} /> : null}
        </View>
        <Text variant="caption" muted style={styles.label}>
          {children}
        </Text>
      </Pressable>
      {error ? (
        <Text variant="caption" style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: { gap: spacing.xs },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xs },
    box: {
      width: dp(24),
      height: dp(24),
      borderRadius: radius.sm,
      borderWidth: 2,
      borderColor: colors.outline,
      backgroundColor: colors.surfaceRaised,
      alignItems: 'center',
      justifyContent: 'center',
    },
    boxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
    boxInvalid: { borderColor: colors.danger },
    label: { flex: 1, lineHeight: 20 },
    error: { color: colors.danger },
  });
