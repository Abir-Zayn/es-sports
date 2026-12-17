import { useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import CloudOff from 'lucide-react-native/icons/cloud-off';
import Trophy from 'lucide-react-native/icons/trophy';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIconTile, SegmentedControl, Text, type SegmentedOption } from '@/components/ui';
import { RankedBoard } from '@/features/tournament/components/ranked-board';
import { StatFilters } from '@/features/tournament/components/stat-filters';
import { StatMessage, StatSkeleton } from '@/features/tournament/components/stat-status';
import { tournamentErrorText } from '@/features/tournament/data/tournament-errors';
import { useTranslation } from '@/i18n';
import { sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';
import type { StatMode } from '@/types/cricket';

import { useLeaderboard, type LeaderboardPeriod } from './use-leaderboard';

/** Top players across every tournament (friendlies never count), filtered by All time, This month, or This week. */
export function LeaderboardsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const [mode, setMode] = useState<StatMode>('bat');
  const [categoryId, setCategoryId] = useState<Record<StatMode, string>>({ bat: 'runs', bowl: 'wickets' });
  const { totals, boards } = useLeaderboard(period);

  const periodOptions: SegmentedOption<LeaderboardPeriod>[] = [
    { id: 'all', label: t('leaderboard.periodAll') },
    { id: 'month', label: t('leaderboard.periodMonth') },
    { id: 'week', label: t('leaderboard.periodWeek') },
  ];
  const modeOptions: { id: StatMode; label: string }[] = [
    { id: 'bat', label: t('profile.career.batting') },
    { id: 'bowl', label: t('profile.career.bowling') },
  ];
  const categories = boards[mode];
  const board = categories.find((c) => c.id === categoryId[mode]) ?? categories[0];
  const emptyTitle = period === 'week'
    ? t('leaderboard.emptyTitleWeek')
    : period === 'month'
      ? t('leaderboard.emptyTitleMonth')
      : t('leaderboard.emptyTitle');
  const refresh = () => void totals.refetch();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <AppIconTile icon={ChevronLeft} backgroundColor={colors.surface} elevated accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
        <Text style={styles.title} accessibilityRole="header">{t('leaderboard.title')}</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={totals.isRefetching} onRefresh={refresh} tintColor={colors.link} />}
      >
        <SegmentedControl options={periodOptions} selected={period} onSelect={setPeriod} height={sizes.iconButton} accessibilityLabel={t('leaderboard.periodA11y')} />
        <StatFilters modes={modeOptions} mode={mode} onMode={setMode} modeLabel={t('leaderboard.statTypeA11y')}
          categories={categories.map((c) => ({ id: c.id, label: c.label }))} category={board?.id ?? ''}
          onCategory={(id) => setCategoryId((current) => ({ ...current, [mode]: id }))} />
        {totals.isPending ? (
          <StatSkeleton label={t('leaderboard.loading')} />
        ) : totals.isError ? (
          <StatMessage icon={CloudOff} message={tournamentErrorText(totals.error)} action={t('common.retry')} onAction={refresh} />
        ) : (totals.data ?? []).length === 0 ? (
          <StatMessage icon={Trophy} title={emptyTitle} message={t('leaderboard.emptyMessage')} />
        ) : board ? (
          <RankedBoard key={`${period}-${board.id}`} board={board} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
    title: typography.headlineLg,
    content: { paddingHorizontal: sizes.gutter, paddingBottom: spacing.xl * 2, gap: spacing.lg },
  });
