import type { ComponentType } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

export type AppTab<T extends string> = {
  id: T;
  label: string;
  /** A lucide icon before the label. */
  icon?: ComponentType<{ size?: number; color?: string }>;
};

type Props<T extends string> = {
  tabs: AppTab<T>[];
  selected: T;
  onSelect: (id: T) => void;
  /** Gives unselected chips a muted fill. On by default; off leaves them transparent. */
  outlined?: boolean;
};

/** A row of chips where one is selected: peach with coral text when on, muted gray otherwise. */
export function AppTabs<T extends string>({ tabs, selected, onSelect, outlined = true }: Props<T>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const on = tab.id === selected;
        const ink = on ? colors.link : colors.textMuted;
        const Icon = tab.icon;
        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            hitSlop={{ top: dp(6), bottom: dp(6) }}
            onPress={() => onSelect(tab.id)}
            style={[styles.tab, !outlined && styles.tabFlat, on && styles.tabOn]}
          >
            {Icon ? <Icon size={sizes.iconSmall} color={ink} /> : null}
            <Text style={[styles.label, { color: ink }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', gap: spacing.sm },
    tab: {
      minHeight: dp(36),
      paddingHorizontal: dp(16),
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: colors.surfaceRaised,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: dp(6),
    },
    tabFlat: { backgroundColor: 'transparent' },
    tabOn: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft },
    label: typography.labelSm,
  });
