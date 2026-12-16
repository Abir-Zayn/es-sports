import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppTabs, Text } from '@/components/ui';
import { dp, radius, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';
import type { StatMode } from '@/types/cricket';

type Props = {
  modes: { id: StatMode; label: string }[]; mode: StatMode; onMode: (mode: StatMode) => void; modeLabel: string;
  categories: { id: string; label: string }[]; category: string; onCategory: (id: string) => void;
};

/** Batting or bowling as two headings, then the leaderboards of the chosen one as chips. */
export function StatFilters({ modes, mode, onMode, modeLabel, categories, category, onCategory }: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.gap}>
      <View style={styles.modes} accessibilityRole="tablist" accessibilityLabel={modeLabel}>
        {modes.map(({ id, label }) => {
          const on = id === mode;
          return (
            <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onMode(id)} style={styles.mode}>
              <Text style={[styles.modeText, on && styles.modeTextOn]}>{label}</Text>
              <View style={[styles.bar, on && styles.barOn]} />
            </Pressable>
          );
        })}
      </View>
      {/* Keyed by mode, so the chips of the other one start from the left. */}
      <ScrollView key={mode} horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.chips}>
        <AppTabs tabs={categories} selected={category} onSelect={onCategory} />
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    gap: { gap: spacing.md },
    modes: { flexDirection: 'row', gap: spacing.xl },
    mode: { minHeight: dp(48), justifyContent: 'center', gap: spacing.xs },
    modeText: { ...typography.headlineLg, color: colors.textMuted },
    modeTextOn: { color: colors.text },
    bar: { width: dp(20), height: dp(4), borderRadius: radius.pill },
    barOn: { backgroundColor: colors.primary },
    // The chips scroll edge to edge while the rest keeps its gutter.
    scroll: { marginHorizontal: -sizes.gutter, flexGrow: 0 },
    chips: { paddingHorizontal: sizes.gutter },
  });
