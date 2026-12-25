import { router, usePathname } from 'expo-router';
import CloudOff from 'lucide-react-native/icons/cloud-off';
import Trophy from 'lucide-react-native/icons/trophy';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand/brand-mark';
import { LiveMatchCard } from '@/components/match/live-match-card';
import { AppTabs, LanguagePill, Text } from '@/components/ui';
import { MatchMonthList } from '@/features/matches/match-month-list';
import { StatMessage, StatSkeleton } from '@/features/tournament/components/stat-status';
import { useTranslation } from '@/i18n';
import { dp, sizes, spacing, useTheme, useThemedStyles } from '@/theme';

import { AccountBar } from '../components/account-bar';
import { LoginSheet } from '../components/login-sheet';
import type { PublicList } from '../types';
import { usePublicMatches } from '../utils/use-public-matches';

const EMPTY = { live: 'watch.emptyLive', upcoming: 'watch.emptyUpcoming', previous: 'watch.emptyPrevious' } as const;

/**
 * The first screen without an account: live scores, upcoming matches and results. A finished match opens
 * its scorecard; everything else asks to log in.
 */
export function WatchScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [list, setList] = useState<PublicList>('live');
  const [asking, setAsking] = useState(false);
  const { data, isError, isRefetchError, refetch } = usePublicMatches(list, usePathname() === '/watch');
  const [pulling, setPulling] = useState(false);
  const ask = () => setAsking(true);
  const go = (path: '/login' | '/sign-up') => {
    setAsking(false);
    router.push(path);
  };
  // Only a pull shows the spinner; the live score's own refreshing stays quiet.
  const pull = async () => {
    setPulling(true);
    await refetch();
    setPulling(false);
  };

  function content() {
    if (!data) {
      return isError
        ? <StatMessage icon={CloudOff} message={t('matches.loadError')} action={t('common.retry')} onAction={() => void refetch()} />
        : <StatSkeleton label={t('matches.loading')} />;
    }
    if (data.live.length + data.fixtures.length === 0) {
      return list === 'live'
        ? <StatMessage icon={Trophy} title={t(EMPTY.live)} message={t('watch.emptyLiveBody')} action={t('watch.seePrevious')} onAction={() => setList('previous')} />
        : <StatMessage icon={Trophy} message={t(EMPTY[list])} />;
    }
    return (
      <>
        {isRefetchError ? <Text variant="caption" muted accessibilityLiveRegion="polite">{t('watch.outOfDate')}</Text> : null}
        {data.live.map((match) => <LiveMatchCard key={match.id} match={match} onPress={ask} fullWidth />)}
        <MatchMonthList fixtures={data.fixtures} newestFirst={list === 'previous'}
          onOpen={list === 'previous' ? ({ id }) => router.push({ pathname: '/watch/[id]', params: { id } }) : ask} />
      </>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={pulling} onRefresh={() => void pull()} tintColor={colors.textMuted} />}>
        <View style={styles.topBar}>
          <BrandMark size={dp(30)} />
          <LanguagePill />
        </View>
        <Text variant="title" accessibilityRole="header">{t('watch.title')}</Text>
        <AppTabs<PublicList> selected={list} onSelect={setList} tabs={[
          { id: 'live', label: t('watch.live') },
          { id: 'upcoming', label: t('matches.tabUpcoming') },
          { id: 'previous', label: t('watch.previous') },
        ]} />
        {content()}
      </ScrollView>
      <AccountBar />
      <LoginSheet visible={asking} onClose={() => setAsking(false)} onLogin={() => go('/login')} onSignUp={() => go('/sign-up')} />
    </SafeAreaView>
  );
}

const createStyles = () =>
  StyleSheet.create({
    screen: { flex: 1 },
    content: { paddingHorizontal: sizes.gutter, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: spacing.lg },
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  });
