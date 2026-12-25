import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TeamScoreRow } from '@/components/match/team-score-row';
import { Text } from '@/components/ui';
import { InningsCards, MatchCompactHeader, MatchLoadState } from '@/features/match';
import { useTranslation } from '@/i18n';
import { sizes, spacing, typography } from '@/theme';

import { AccountBar } from '../components/account-bar';
import { usePublicScorecard } from '../utils/use-public-scorecard';

/** A finished match for someone without an account: the result, both scores, and each innings' full card. */
export function PublicScorecardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const query = usePublicScorecard(id ?? '');
  const view = query.data?.view;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/watch'));

  return (
    <SafeAreaView style={styles.screen} edges={['bottom']}>
      <MatchCompactHeader title={view?.header.title ?? ''} live={false} onBack={goBack}
        subtitle={view ? query.data?.tournament ?? t('home.repo.friendlyMatch') : ''} />
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        {!view ? <MatchLoadState query={query} label={t('match.loadingScorecard')} /> : (
          <>
            <View style={styles.result}>
              <Text accessibilityRole="header" style={styles.summary}>{view.summary}</Text>
              {view.sides.map((side, index) => (
                <TeamScoreRow key={index} team={{ ...side.team, score: side.score, overs: side.overs, batting: true }} />
              ))}
            </View>
            {view.innings.length > 0 ? <InningsCards innings={view.innings} /> : null}
          </>
        )}
      </ScrollView>
      <AccountBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: sizes.gutter, paddingTop: spacing.md, paddingBottom: spacing.xl, gap: sizes.sectionGap },
  result: { gap: spacing.md },
  summary: typography.headlineLg,
});
