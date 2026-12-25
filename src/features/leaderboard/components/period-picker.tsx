import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { Sheet } from '@/features/tournament/roster/components/sheet';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { LeaderboardPeriod } from '../types';

const PERIODS = [
  { id: 'all', label: 'leaderboard.periodAll' }, { id: 'month', label: 'leaderboard.periodMonth' }, { id: 'week', label: 'leaderboard.periodWeek' },
] as const;

type Props = { period: LeaderboardPeriod; onChange: (period: LeaderboardPeriod) => void };

/** The time filter: a pill with the current choice, opening the three choices in a sheet. */
export function PeriodPicker({ period, onChange }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);
  const current = t(PERIODS.find((item) => item.id === period)?.label ?? 'leaderboard.periodAll');
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t('leaderboard.periodA11y')}, ${current}`} hitSlop={dp(4)}
        onPress={() => setOpen(true)} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
        <Text style={styles.label}>{current}</Text>
        <ChevronDown size={sizes.iconSmall} color={colors.textMuted} />
      </Pressable>
      <Sheet visible={open} title={t('leaderboard.periodA11y')} onClose={() => setOpen(false)}>
        <View accessibilityRole="radiogroup" style={styles.options}>
          {PERIODS.map(({ id, label }) => {
            const on = id === period;
            return (
              <Pressable key={id} accessibilityRole="radio" accessibilityLabel={t(label)} accessibilityState={{ checked: on }}
                onPress={() => { onChange(id); setOpen(false); }} style={({ pressed }) => [styles.option, on && styles.optionOn, pressed && styles.pressed]}>
                <Text style={styles.optionText}>{t(label)}</Text>
                {on ? <Check size={dp(20)} color={colors.link} /> : null}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    pill: { minHeight: dp(48), flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: colors.surfaceRaised },
    pressed: { opacity: 0.6 },
    label: typography.labelMd,
    options: { gap: spacing.sm },
    option: {
      minHeight: dp(56), flexDirection: 'row', alignItems: 'center', paddingHorizontal: dp(20), borderRadius: radius.md,
      borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surfaceRaised,
    },
    optionOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
    optionText: { ...typography.bodyMd, flex: 1 },
  });
