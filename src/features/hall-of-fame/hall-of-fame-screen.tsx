import { useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Clock from 'lucide-react-native/icons/clock';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIconTile, Button, SegmentedControl, Text } from '@/components/ui';
import { PlacePicker } from '@/features/leaderboard/components/place-picker';
import { usePlaceName } from '@/features/leaderboard/utils/use-place-name';
import { NO_PLACE, savedPlace, type PlaceChoice } from '@/features/places';
import { tournamentErrorText } from '@/features/tournament/data/tournament-errors';
import { formatDate, useTranslation } from '@/i18n';
import { dp, sizes, spacing, typography, useTheme } from '@/theme';

import { BOARD } from './components/board-colors';
import { BoardEmpty } from './components/board-empty';
import { BoardPicks } from './components/board-picks';
import { HonoursBoard } from './components/honours-board';
import { HowItWorks } from './components/how-it-works';
import { NomineeList } from './components/nominee-list';
import { SeamRing } from './components/seam-ring';
import { TeamAward } from './components/team-award';
import { periodName, voteOpens } from './period';
import type { HallKind } from './types';
import { useHallOfFame } from './use-hall-of-fame';

const TITLES = {
  month: { tab: 'hallOfFame.month', player: 'hallOfFame.titleMonth', team: 'hallOfFame.teamMonth' },
  season: { tab: 'hallOfFame.season', player: 'hallOfFame.titleSeason', team: 'hallOfFame.teamSeason' },
  year: { tab: 'hallOfFame.year', player: 'hallOfFame.titleYear', team: 'hallOfFame.teamYear' },
} as const;

/** Player and team of the month, season and year on an honours board, for the country, a division or an area, with a fan vote. */
export function HallOfFameScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [kind, setKind] = useState<HallKind>('month');
  /** How many periods back; null for the latest one worth showing. */
  const [chosen, setChosen] = useState<number | null>(null);
  const [place, setPlace] = useState<PlaceChoice>(NO_PLACE);
  const [pulling, setPulling] = useState(false);
  const where = place.area ? { areaId: place.area.id } : place.division ? { division: place.division } : {};
  const { hall, back, photos, profile, setVote } = useHallOfFame(kind, chosen, where);
  const placeName = usePlaceName()(place);
  const data = hall.isError ? undefined : hall.data;
  const openPlayer = ({ id, name }: { id: string; name: string }) => router.push({ pathname: '/player/[id]', params: { id, name } });
  // Only a pull shows the spinner: a vote reads the counts again quietly.
  const onPull = () => { setPulling(true); void hall.refetch().finally(() => setPulling(false)); };

  function empty() {
    if (place.division) {
      return <BoardEmpty title={t(back === 0 ? 'hallOfFame.emptyRunning' : 'hallOfFame.emptyPast')} note={t('hallOfFame.emptyPlaceNote', { place: placeName })}
        action={t('leaderboard.showCountry')} onAction={() => setPlace(NO_PLACE)} />;
    }
    return back === 0
      ? <BoardEmpty title={t('hallOfFame.emptyRunning')} note={t('hallOfFame.emptyRunningNote')} action={t('leaderboard.seeTournaments')} onAction={() => router.push('/tournaments')} />
      : <BoardEmpty title={t('hallOfFame.emptyPast')} note={t('hallOfFame.emptyPastNote')} action={t('hallOfFame.seeRunning')} onAction={() => setChosen(0)} />;
  }

  function board() {
    if (hall.isError) {
      return (
        <View style={styles.error} accessibilityLiveRegion="polite">
          <Text style={styles.boardText}>{tournamentErrorText(hall.error)}</Text>
          <Button label={t('common.retry')} variant="secondary" onPress={() => void hall.refetch()} />
        </View>
      );
    }
    if (!data) {
      return (
        <View style={styles.loading} accessible accessibilityLabel={t('hallOfFame.loading')} accessibilityState={{ busy: true }}>
          <SeamRing size={dp(152)} color={BOARD.gilt} open>{null}</SeamRing>
        </View>
      );
    }
    if (data.players.length === 0) return empty();
    const status = data.status === 'voting' ? t('hallOfFame.until', { date: formatDate(data.voteUntil, 'd MMMM') })
      : data.status === 'final' ? t('hallOfFame.closed') : back === 0 ? t('hallOfFame.opens', { date: voteOpens(data) }) : null;
    return (
      <>
        <BoardPicks key={`${kind}-${data.startsOn}-${placeName}`} hall={data} photos={photos} onOpen={openPlayer} />
        {status ? (
          <View style={styles.status}>
            <Clock size={sizes.iconSmall} color={BOARD.inkMuted} />
            <Text style={styles.statusText}>{status}</Text>
          </View>
        ) : null}
      </>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <AppIconTile icon={ChevronLeft} backgroundColor={colors.surface} elevated accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
        <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>{t('routes.hallOfFame')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={onPull} tintColor={colors.link} />}>
        <View style={styles.filters}>
          <SegmentedControl accessibilityLabel={t('hallOfFame.periodA11y')} selected={kind} onSelect={(next) => { setKind(next); setChosen(null); }}
            options={(['month', 'season', 'year'] as const).map((id) => ({ id, label: t(TITLES[id].tab) }))} />
          <View style={styles.place}>
            <PlacePicker place={place} onChange={setPlace} home={savedPlace(profile)} onAddHome={() => router.push('/profile/edit')} />
          </View>
        </View>
        <HonoursBoard title={t(TITLES[kind].player)} period={data ? periodName(kind, data) : ' '}
          onOlder={data?.hasOlder ? () => setChosen(back + 1) : undefined} onNewer={data && back > 0 ? () => setChosen(back - 1) : undefined}>
          {board()}
        </HonoursBoard>
        {data && data.players.length > 0
          ? <NomineeList hall={data} photos={photos} viewerId={profile.id} onVote={setVote} onOpen={openPlayer} /> : null}
        {data ? <TeamAward title={t(TITLES[kind].team)} teams={data.teams} running={data.status === 'running'}
          onOpen={(team) => router.push({ pathname: '/team/[id]', params: { id: team.id } })} /> : null}
        {data ? <HowItWorks open={data.players.length === 0} /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
  title: { ...typography.headlineLg, flex: 1 },
  content: { paddingHorizontal: sizes.gutter, paddingBottom: spacing.xxl * 2, gap: spacing.xxl },
  filters: { gap: spacing.sm, marginBottom: -spacing.lg },
  place: { flexDirection: 'row' },
  loading: { alignItems: 'center', minHeight: dp(260) },
  error: { alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.xl },
  boardText: { color: BOARD.ink, textAlign: 'center' },
  status: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  statusText: { ...typography.labelMd, color: BOARD.inkMuted },
});
