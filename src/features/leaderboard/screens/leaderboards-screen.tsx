import { useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import CloudOff from 'lucide-react-native/icons/cloud-off';
import Trophy from 'lucide-react-native/icons/trophy';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIconTile, Text } from '@/components/ui';
import { NO_PLACE, type PlaceChoice } from '@/features/places';
import { StatMessage, StatSkeleton } from '@/features/tournament/components/stat-status';
import { tournamentErrorText } from '@/features/tournament/data/tournament-errors';
import { useTranslation } from '@/i18n';
import { sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';
import type { StatLeader } from '@/types/cricket';

import { ListTabs } from '../components/list-tabs';
import { PeriodPicker } from '../components/period-picker';
import { PlacePicker } from '../components/place-picker';
import { Podium } from '../components/podium';
import { RankRow } from '../components/rank-row';
import type { LeaderboardMetric, LeaderboardMode, LeaderboardPeriod } from '../types';
import { useLeaderImages } from '../utils/use-leader-images';
import { useLeaderboard } from '../utils/use-leaderboard';
import { usePlaceName } from '../utils/use-place-name';

const EMPTY_TITLES = { all: 'leaderboard.emptyTitle', month: 'leaderboard.emptyTitleMonth', week: 'leaderboard.emptyTitleWeek' } as const;
const PODIUM = 3;
const NO_LEADERS: StatLeader[] = [];

/** Top teams, batters and bowlers across every tournament, for the country or any division or area of it. */
export function LeaderboardsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [mode, setMode] = useState<LeaderboardMode>('team');
  const [metrics, setMetrics] = useState<Record<LeaderboardMode, LeaderboardMetric>>({ team: 'wins', bat: 'runs', bowl: 'wickets' });
  const [place, setPlace] = useState<PlaceChoice>(NO_PLACE);
  const [period, setPeriod] = useState<LeaderboardPeriod>('all');
  const metric = metrics[mode];
  const isTeam = mode === 'team';
  const { board, home, inPlace, avatarUri } = useLeaderboard(metric, place, period);
  const placeName = usePlaceName()(place);
  const ready = board.isError ? undefined : board.data;
  const ranked = ready?.board;
  const own = ready?.own;
  const leaders = ranked?.leaders ?? NO_LEADERS;
  const images = useLeaderImages(leaders, isTeam ? ready?.logos ?? {} : undefined);

  const open = useCallback((leader: StatLeader) => {
    if (!leader.id) return;
    if (isTeam) router.push({ pathname: '/team/[id]', params: { id: leader.id } });
    else router.push({ pathname: '/player/[id]', params: { id: leader.id, name: leader.name } });
  }, [isTeam, router]);
  const refresh = () => { void board.refetch(); };

  function status() {
    if (board.isError) {
      return <StatMessage icon={CloudOff} message={tournamentErrorText(board.error)} action={t('common.retry')} onAction={refresh} />;
    }
    if (!ranked) return <StatSkeleton label={t('leaderboard.loading')} />;
    if (leaders.length > 0) return null;
    // A list with a minimum: results may exist without anyone reaching it.
    const title = ranked.note ? t('leaderboard.nobodyQualifies') : place.division ? t('leaderboard.emptyPlace', { place: placeName }) : t(EMPTY_TITLES[period]);
    // Always a way on: a longer time, then a wider place, then where the results come from.
    const [action, onAction] = period !== 'all'
      ? [t('leaderboard.showAllTime'), () => setPeriod('all')] as const
      : place.division
        ? [t('leaderboard.showCountry'), () => setPlace(NO_PLACE)] as const
        : [t('leaderboard.seeTournaments'), () => router.push('/tournaments')] as const;
    return <StatMessage icon={Trophy} title={title} message={ranked.note ?? t(place.division ? 'leaderboard.emptyPlaceMessage' : 'leaderboard.emptyMessage')}
      action={action} onAction={onAction} />;
  }

  const ownPhoto = isTeam ? (own?.id ? images?.[own.id] : null) : avatarUri;
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <AppIconTile icon={ChevronLeft} backgroundColor={colors.surface} elevated accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>{t('leaderboard.title')}</Text>
      </View>
      <View style={styles.filters}>
        <PlacePicker place={place} onChange={setPlace} home={home} onAddHome={() => router.push('/profile/edit')} />
        <PeriodPicker period={period} onChange={setPeriod} />
      </View>
      <FlatList
        data={leaders.slice(PODIUM)}
        keyExtractor={(leader) => leader.id ?? `${leader.rank}-${leader.name}`}
        renderItem={({ item }) => (
          <RankRow leader={item} unit={ranked?.unit ?? ''} secondaryHeading={ranked?.secondaryHeading ?? ''} own={item.id === own?.id}
            imageUri={item.id ? images?.[item.id] : null} onOpen={open} />
        )}
        ListHeaderComponent={(
          <View style={styles.top}>
            <ListTabs mode={mode} onMode={setMode} metric={metric}
              onMetric={(next) => setMetrics((current) => ({ ...current, [mode]: next }))} />
            {status()}
            {ranked && leaders.length > 0 ? (
              <>
                {ranked.note ? <Text variant="caption" muted style={styles.note}>{ranked.note}</Text> : null}
                <Podium key={`${metric}-${placeName}-${period}`} leaders={leaders} unit={ranked.unit} secondaryHeading={ranked.secondaryHeading}
                  images={images} onOpen={open} />
              </>
            ) : null}
          </View>
        )}
        contentContainerStyle={styles.content}
        initialNumToRender={10}
        refreshControl={<RefreshControl refreshing={board.isRefetching} onRefresh={refresh} tintColor={colors.link} />}
      />
      {ranked && own ? (
        <View style={styles.bar}>
          <RankRow leader={own} unit={ranked.unit} secondaryHeading={ranked.secondaryHeading} imageUri={ownPhoto} own
            caption={t(isTeam ? 'leaderboard.yourTeamRank' : 'leaderboard.yourRank')} onOpen={open} />
        </View>
      ) : ranked && leaders.length > 0 && !isTeam && inPlace ? (
        <View style={styles.bar}><Text variant="caption" muted style={styles.note}>{t('leaderboard.notRanked')}</Text></View>
      ) : null}
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
    title: { ...typography.headlineLg, flex: 1 },
    filters: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: sizes.gutter, paddingBottom: spacing.sm },
    content: { paddingHorizontal: sizes.gutter, paddingBottom: spacing.xl, gap: spacing.sm },
    top: { gap: spacing.lg, paddingBottom: spacing.sm },
    note: { textAlign: 'center' },
    bar: {
      paddingHorizontal: sizes.gutter, paddingVertical: spacing.sm, backgroundColor: colors.background,
      borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border,
    },
  });
