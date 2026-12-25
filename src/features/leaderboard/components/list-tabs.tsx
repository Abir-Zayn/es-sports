import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppTabs, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import type { LeaderboardMetric, LeaderboardMode } from '../types';
import { LEADERBOARD_METRICS } from '../utils/use-leaderboard';

const MODES = [
  { id: 'team', label: 'leaderboard.teams' }, { id: 'bat', label: 'profile.career.batting' }, { id: 'bowl', label: 'profile.career.bowling' },
] as const;

type Props = {
  mode: LeaderboardMode; onMode: (mode: LeaderboardMode) => void;
  metric: LeaderboardMetric; onMetric: (metric: LeaderboardMetric) => void;
};

/** What is ranked: teams, batters or bowlers as tabs, then what they are ranked by. */
export function ListTabs({ mode, onMode, metric, onMetric }: Props) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.gap}>
      <View accessibilityRole="tablist" accessibilityLabel={t('leaderboard.statTypeA11y')} style={styles.tabs}>
        {MODES.map(({ id, label }) => {
          const on = id === mode;
          return (
            <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => onMode(id)}
              style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
              <Text style={[styles.label, on && styles.labelOn]}>{t(label)}</Text>
              <View style={[styles.line, on && styles.lineOn]} />
            </Pressable>
          );
        })}
      </View>
      {/* The chips fit on one row; they scroll only with large text. Keyed by list, so another one starts from the left. */}
      <ScrollView key={mode} horizontal showsHorizontalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.chips}>
        <AppTabs<LeaderboardMetric> tabs={LEADERBOARD_METRICS[mode].map((id) => ({ id, label: t(`leaderboard.metric.${id}`) }))}
          selected={metric} onSelect={onMetric} />
      </ScrollView>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    gap: { gap: spacing.lg },
    tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    tab: { flex: 1, minHeight: dp(48), alignItems: 'center', justifyContent: 'center' },
    pressed: { opacity: 0.6 },
    label: { ...typography.headlineMd, color: colors.textMuted },
    labelOn: { color: colors.text },
    line: { position: 'absolute', bottom: 0, width: dp(48), height: dp(3), borderRadius: radius.pill },
    lineOn: { backgroundColor: colors.primary },
    scroll: { marginHorizontal: -sizes.gutter, flexGrow: 0 },
    chips: { paddingHorizontal: sizes.gutter },
  });
