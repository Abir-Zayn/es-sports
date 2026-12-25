import { useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIconTile, SegmentedControl, Text } from '@/components/ui';
import { PlacePicker } from '@/features/leaderboard/components/place-picker';
import { usePlaceName } from '@/features/leaderboard/utils/use-place-name';
import { NO_PLACE, savedPlace, type PlaceChoice } from '@/features/places';
import { useTranslation } from '@/i18n';
import { sizes, spacing, typography, useTheme } from '@/theme';

import { HallBoard, KINDS, type Spot } from './components/hall-board';
import { HowItWorks } from './components/how-it-works';
import { NomineeList } from './components/nominee-list';
import { TeamAward } from './components/team-award';
import type { HallKind } from './types';
import { useHallOfFame } from './use-hall-of-fame';

const TABS = { month: 'hallOfFame.month', season: 'hallOfFame.season', year: 'hallOfFame.year' } as const;
const TEAM_TITLES = { month: 'hallOfFame.teamMonth', season: 'hallOfFame.teamSeason', year: 'hallOfFame.teamYear' } as const;
/** No period chosen: each award shows the latest one worth showing. */
const LATEST = { month: null, season: null, year: null };

/** Players and teams of the month, season and year, for the country, a division or an area: a board to swipe, with the fan vote below. */
export function HallOfFameScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  /** The winner on the board. The rest of the page is about the same award. */
  const [spot, setSpot] = useState<Spot>({ kind: 'month', pick: 'system' });
  /** How many periods back each award shows. */
  const [chosen, setChosen] = useState<Record<HallKind, number | null>>(LATEST);
  const [place, setPlace] = useState<PlaceChoice>(NO_PLACE);
  const [pulling, setPulling] = useState(false);
  const where = place.area ? { areaId: place.area.id } : place.division ? { division: place.division } : {};
  const { halls, photos, profile, setVote } = useHallOfFame(chosen, where);
  const placeName = usePlaceName()(place);
  const { kind } = spot;
  const { data } = halls[kind];
  const openPlayer = ({ id, name }: { id: string; name: string }) => router.push({ pathname: '/player/[id]', params: { id, name } });
  // Only a pull shows the spinner: a vote reads the counts again quietly.
  const onPull = () => { setPulling(true); void Promise.all(KINDS.map((each) => halls[each].refetch())).finally(() => setPulling(false)); };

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
          <SegmentedControl accessibilityLabel={t('hallOfFame.periodA11y')} selected={kind} onSelect={(next) => setSpot({ kind: next, pick: 'system' })}
            options={KINDS.map((id) => ({ id, label: t(TABS[id]) }))} />
          <View style={styles.place}>
            <PlacePicker place={place} onChange={setPlace} home={savedPlace(profile)} onAddHome={() => router.push('/profile/edit')} />
          </View>
        </View>
        <HallBoard halls={halls} photos={photos} spot={spot} onSpot={setSpot}
          onPeriod={(of, back) => setChosen((all) => ({ ...all, [of]: back }))}
          placeName={place.division ? placeName : undefined} onCountry={() => setPlace(NO_PLACE)}
          onTournaments={() => router.push('/tournaments')} onOpen={openPlayer} />
        {data && data.players.length > 0
          ? <NomineeList hall={data} photos={photos} viewerId={profile.id} onVote={(playerId, on) => setVote(kind, playerId, on)} onOpen={openPlayer} /> : null}
        {data ? <TeamAward title={t(TEAM_TITLES[kind])} teams={data.teams} running={data.status === 'running'}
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
});
