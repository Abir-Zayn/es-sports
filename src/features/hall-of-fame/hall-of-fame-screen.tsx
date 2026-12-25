import { useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Trophy from 'lucide-react-native/icons/trophy';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIconTile, Button, SegmentedControl, Text } from '@/components/ui';
import { PlacePicker } from '@/features/leaderboard/components/place-picker';
import { NO_PLACE, savedPlace, type PlaceChoice } from '@/features/places';
import { tournamentErrorText } from '@/features/tournament/data/tournament-errors';
import { formatDate, useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { voteShare, type HallCard } from './awards';
import { CARD_RATIO, FameCard } from './components/fame-card';
import { NomineeRow } from './components/nominee-row';
import { periodName, PeriodStepper } from './components/period-stepper';
import type { HallKind, HallList } from './types';
import { useHallCards } from './use-hall-cards';
import { useHallOfFame } from './use-hall-of-fame';

const TITLES = {
  player: { month: 'hallOfFame.titleMonth', season: 'hallOfFame.titleSeason', year: 'hallOfFame.titleYear' },
  team: { month: 'hallOfFame.teamMonth', season: 'hallOfFame.teamSeason', year: 'hallOfFame.teamYear' },
} as const;
/** Gold leads at up to 300 wide; silver sits a step smaller. Both keep card text ≥ 12. */
const GOLD_MAX = dp(300);
const SILVER_SCALE = 0.88;
/** The last finished period: its winners are known. */
const LAST = 1;

/** Player and team of the month, season and year, for the country, a division or an area, with a fan vote for players. */
export function HallOfFameScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const { width: screenWidth } = useWindowDimensions();
  const [list, setList] = useState<HallList>('player');
  const [kind, setKind] = useState<HallKind>('month');
  const [back, setBack] = useState(LAST);
  const [place, setPlace] = useState<PlaceChoice>(NO_PLACE);
  const where = place.area ? { areaId: place.area.id } : place.division ? { division: place.division } : {};
  const { hall, photos, profile, setVote } = useHallOfFame(kind, back, where);
  const data = hall.data;
  const cards = useHallCards(data, list, photos);
  const goldWidth = Math.max(0, Math.min(screenWidth - sizes.gutter * 2, GOLD_MAX));
  const widthOf = (tier: HallCard['tier']) => Math.round(tier === 'gold' ? goldWidth : goldWidth * SILVER_SCALE);
  const openPlayer = (id: string, name: string) => router.push({ pathname: '/player/[id]', params: { id, name } });
  const open = (card: HallCard) => (list === 'team' ? router.push({ pathname: '/team/[id]', params: { id: card.id } }) : openPlayer(card.id, card.name));

  function content() {
    if (hall.isError) {
      return (
        <View style={styles.status} accessibilityLiveRegion="polite">
          <Text muted>{tournamentErrorText(hall.error)}</Text>
          <Button label={t('common.retry')} variant="secondary" onPress={() => void hall.refetch()} />
        </View>
      );
    }
    if (!data) {
      return (
        <View style={styles.cards} accessible accessibilityLabel={t('hallOfFame.loading')} accessibilityState={{ busy: true }}>
          <View style={[styles.placeholder, { width: goldWidth, height: goldWidth * CARD_RATIO }]} />
        </View>
      );
    }
    if (cards.length === 0) {
      return (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><Trophy size={dp(28)} color={colors.textMuted} /></View>
          <Text style={styles.emptyTitle}>{t('hallOfFame.emptyTitle')}</Text>
          <Text muted style={styles.center}>{t('hallOfFame.emptyMessage')}</Text>
          {back > 0 ? <Button label={t('hallOfFame.seeRunning')} variant="secondary" onPress={() => setBack(0)} /> : null}
        </View>
      );
    }
    const voting = data.status === 'voting';
    const voted = data.players.some((player) => player.votes > 0);
    const intro = list === 'team' ? t(data.status === 'running' ? 'hallOfFame.introRunningTeams' : 'hallOfFame.introTeams')
      : voting ? t('hallOfFame.introVoting', { date: formatDate(data.voteUntil, 'd MMMM') })
        : t(data.status === 'running' ? 'hallOfFame.introRunning' : 'hallOfFame.introFinal');
    const trophies = (
      <View style={styles.cards}>
        {cards.map((card) => (
          // Another period, place or winner starts face down again.
          <FameCard key={`${list}-${kind}-${data.startsOn}-${place.division}-${place.area?.id ?? ''}-${card.tier}-${card.id}`} card={card}
            width={widthOf(card.tier)} title={t(TITLES[list][kind])}
            openLabel={t(list === 'team' ? 'hallOfFame.viewTeam' : 'hallOfFame.viewCareer')} onOpen={() => open(card)} />
        ))}
      </View>
    );
    const nominees = list === 'team' ? null : (
      <View style={styles.list}>
        <Text style={styles.heading} accessibilityRole="header">{t('hallOfFame.nominees')}</Text>
        {data.players.map((player) => (
          <NomineeRow key={player.id} player={player} own={player.id === profile.id} photo={photos[player.id]} share={voting || voted ? voteShare(player, data.players) : undefined}
            onVote={voting ? (on) => setVote(player.id, on) : undefined} onOpen={() => openPlayer(player.id, player.name)} />
        ))}
      </View>
    );
    return (
      <>
        <Text muted style={styles.center}>{intro}</Text>
        {/* While voting is open the vote comes first; afterwards the winners do. */}
        {voting ? nominees : trophies}
        {voting ? trophies : nominees}
        <Text muted style={styles.rule}>{t(list === 'team' ? 'hallOfFame.ruleTeams' : 'hallOfFame.rule')}</Text>
      </>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <AppIconTile icon={ChevronLeft} size={sizes.iconButton} borderRadius={radius.pill} accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
        <Text variant="title" accessibilityRole="header">{t('routes.hallOfFame')}</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={hall.isRefetching} onRefresh={() => void hall.refetch()} tintColor={colors.link} />}>
        <SegmentedControl accessibilityLabel={t('hallOfFame.listA11y')} selected={list} onSelect={setList}
          options={[{ id: 'player', label: t('hallOfFame.players') }, { id: 'team', label: t('hallOfFame.teams') }]} />
        <SegmentedControl accessibilityLabel={t('hallOfFame.periodA11y')} selected={kind} onSelect={(next) => { setKind(next); setBack(LAST); }}
          options={[{ id: 'month', label: t('hallOfFame.month') }, { id: 'season', label: t('hallOfFame.season') }, { id: 'year', label: t('hallOfFame.year') }]} />
        <View style={styles.place}>
          <PlacePicker place={place} onChange={setPlace} home={savedPlace(profile)} onAddHome={() => router.push('/profile/edit')} />
        </View>
        <PeriodStepper label={data ? periodName(kind, data.startsOn, data.endsOn) : ' '}
          onOlder={data?.hasOlder ? () => setBack(back + 1) : undefined} onNewer={back > 0 ? () => setBack(back - 1) : undefined} />
        {content()}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
    content: { paddingHorizontal: sizes.gutter, paddingBottom: spacing.xl * 2, gap: spacing.lg },
    place: { flexDirection: 'row' },
    cards: { alignItems: 'center', gap: spacing.xl },
    placeholder: { borderRadius: radius.lg, backgroundColor: colors.surfaceRaised },
    list: { gap: spacing.sm },
    heading: typography.headlineMd,
    rule: { ...typography.bodySm, textAlign: 'center' },
    status: { gap: spacing.md, paddingVertical: spacing.xl },
    empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl },
    emptyIcon: { width: dp(56), height: dp(56), borderRadius: radius.pill, backgroundColor: colors.surfaceRaised, alignItems: 'center', justifyContent: 'center' },
    emptyTitle: { ...typography.labelMd, textAlign: 'center' },
    center: { textAlign: 'center' },
  });
