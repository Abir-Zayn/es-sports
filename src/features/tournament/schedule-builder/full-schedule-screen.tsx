import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIconTile, Text } from '@/components/ui';
import { isUuid } from '@/features/scoring/data/uuid';
import { radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { useMe } from '../roster/use-roster';
import { ScheduleOverview } from './components/schedule-overview';
import { useSetup } from './schedule-builder-screen';
import { fetchSchedule } from './schedule-repository';
import { byKickoff } from './slots';
import type { ScheduledMatch } from './types';
import { scheduleKey, workingKey } from './use-schedule-builder';

/** The whole schedule on its own page, by day or by group. Shows the matches being drawn before they are published. */
export function FullScheduleScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const me = useMe();
  const params = useLocalSearchParams<{ tournamentId?: string }>();
  const tournamentId = params.tournamentId && isUuid(params.tournamentId) ? params.tournamentId : `draft:${me.id}`;
  const setup = useSetup(tournamentId, me.id);
  const saved = useQuery({ queryKey: scheduleKey(tournamentId), queryFn: () => fetchSchedule(tournamentId) });
  // Set by the builder while it holds changes that are not published; the query never fetches.
  const working = useQuery<ScheduledMatch[] | null>({ queryKey: workingKey(tournamentId), queryFn: () => null, enabled: false });
  const matches = [...(working.data ?? saved.data?.matches ?? [])].filter((m) => !m.cancelled).sort(byKickoff);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/tournament/schedule'));

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <AppIconTile icon={ChevronLeft} size={sizes.iconButton} borderRadius={radius.pill} accessibilityLabel="Back" onPress={goBack} />
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title}>Full schedule</Text>
          {setup.name ? <Text muted numberOfLines={1} style={styles.subtitle}>{setup.name}</Text> : null}
        </View>
      </View>
      {saved.isPending || setup.pending ? (
        <ActivityIndicator color={colors.link} accessibilityLabel="Loading schedule" style={styles.status} />
      ) : (
        <ScheduleOverview matches={matches} venue={setup.setup?.venue ?? ''} groupIds={setup.setup?.plan?.groupIds ?? null} bottomInset={insets.bottom} />
      )}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
    titles: { flex: 1, minWidth: 0 },
    title: typography.headlineLg,
    subtitle: typography.bodySm,
    status: { paddingVertical: spacing.xxl },
  });
