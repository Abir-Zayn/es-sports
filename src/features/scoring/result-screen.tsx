import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { MatchResultSummaryCard } from '@/features/match/components/match-result-summary-card';
import { UnderlineTabs, type UnderlineTabItem } from '@/features/match/components/match-tabs';
import { careerOf, useLedger } from '@/features/profile/career-ledger';
import { addPerformances, emptyCareer } from '@/lib/career-stats';
import { dp, radius, shadows, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { ScorerFrame, ScorerHeader, ScorerNotice } from './components/scorer-ui';
import { sideOf } from './data/sides';
import { otherTeam } from './setup-defaults';
import { sideInnings, sideScoreText } from './engine/innings-list';
import { matchPerformances, rollupCareerStats, type MatchPlayerLine } from './engine/career-stats-rollup';
import { oversLabel } from './engine/score-delivery';
import { useScorer } from './scorer-provider';
import { useScorerRoutes } from './use-scorer-routes';
import { BattingTables } from './result/batting-tables';
import { inningsSides } from './result/innings-sides';
import { topPlayersOf } from './result/top-players';
import { summaryInnings } from './result/summary-data';
import { WormChart } from './result/worm-chart';
import { WicketsCompare } from './result/wickets-compare';
import { PartnershipsCompare } from './result/partnerships-compare';
import { teamOf, wagonBattersOf } from './result/shot-map-data';
import { ShotMapCard } from '@/features/match/components/shot-map/shot-map-card';
import { computeResult, formatMatchResult } from './data/match-result';
import { useTranslation } from '@/i18n';

type SummaryTab = 'all' | 'standings' | 'wagon' | 'careers';

/** The post-match summary: result card, then tabs: the worm, fall of wickets and partnerships; batting cards; shot map; careers. */
export function MatchResultScreen() {
  const { score, savedId, setup, audit } = useScorer();
  const routes = useScorerRoutes();
  const s = useThemedStyles(styles);
  const { t, locale } = useTranslation();
  const ledger = useLedger();
  const [tab, setTab] = useState<SummaryTab>('all');
  const result = useMemo(() => (score ? computeResult(score) : null), [score]);
  const lines = useMemo(() => (score ? matchPerformances(score) : []), [score]);
  const summary = useMemo(() => (score ? summaryInnings(score, setup, audit, locale) : []), [score, setup, audit, locale]);

  if (!score || !result) {
    return (
      <ScorerFrame>
        <ScorerHeader centered title={t('scoring.result.title')} onBack={routes.back} />
        <ScorerNotice>{t('scoring.result.waitSecondInnings')}</ScorerNotice>
        <Button label={t('scoring.wicket.backToScoring')} onPress={() => routes.replace('pad')} />
      </ScorerFrame>
    );
  }

  const test = score.matchDays !== null;
  const summaryTabs: UnderlineTabItem<SummaryTab>[] = [
    { id: 'all', label: t('scoring.result.tabAll') },
    { id: 'standings', label: t('scoring.result.tabInnings') },
    { id: 'wagon', label: t('scoring.result.tabWagon') },
    ...(test ? [] : [{ id: 'careers', label: t('scoring.result.tabCareers') } as const]),
  ];
  const innings = inningsSides(score);
  const order = [innings[0].code, otherTeam(innings[0].code)];
  // Careers count matches scored on this device; this match is left out of "before" so it is added once.
  const before = (line: MatchPlayerLine) => (line.profileId
    ? addPerformances(emptyCareer, careerOf(ledger.filter((m) => m.matchId !== savedId), line.profileId).performances)
    : emptyCareer);
  const careers = rollupCareerStats(lines.filter((l) => l.profileId), before);
  // Figures of a Test are not career figures, so there is nothing to show under Careers.
  const showCareers = !test && tab === 'careers';

  return (
    <ScorerFrame footer={<Button label={t('common.done')} onPress={routes.leave} />}>
      <ScorerHeader centered title={t('scoring.result.title')} onBack={routes.back} />
      <MatchResultSummaryCard headline={formatMatchResult(score, locale) ?? result.result_summary} topPlayers={topPlayersOf(score, locale)}
        stacked={test}
        teams={order.map((code) => ({
          team: score.teams[code], score: sideScoreText(score, code) ?? t('testMatch.didNotBat'), won: result.winner_side === sideOf[code],
          overs: oversLabel(sideInnings(score, code).reduce((sum, i) => sum + i.balls, 0)),
        }))} />
      <View style={s.bleedTabs}>
        <UnderlineTabs tabs={summaryTabs} selected={tab} onSelect={setTab} />
      </View>
      {tab === 'all' ? (
        <>
          <WormChart innings={summary} teams={score.teams} />
          <WicketsCompare innings={summary} teams={score.teams} />
          <PartnershipsCompare innings={summary} teams={score.teams} />
        </>
      ) : null}
      {tab === 'standings' ? <BattingTables sides={innings} teams={score.teams} /> : null}
      {tab === 'wagon' ? (
        <ShotMapCard batters={wagonBattersOf(innings, score.teams)} teams={order.map((code) => teamOf(code, score.teams))}
          empty={(message) => <ScorerNotice>{message}</ScorerNotice>} />
      ) : null}
      {showCareers ? (
        <View style={s.section}>
          <Text accessibilityRole="header" style={s.sectionTitle}>{t('scoring.result.careerUpdated')}</Text>
          {careers.length > 0 ? (
            <View style={s.tableFlat}>
              <View style={[s.tableRow, s.tableHead]}>
                <Text style={[s.headCell, s.colTeam]}>{t('scoring.result.playerCol')}</Text>
                <Text style={[s.headCell, s.colStat]}>M</Text>
                <Text style={[s.headCell, s.colStat]}>WKTS</Text>
                <Text style={[s.headCell, s.colStat]}>AVG</Text>
                <Text style={[s.headCell, s.colPts]}>HS</Text>
              </View>
              {careers.map(({ line, update }) => (
                <View key={line.playerId} style={[s.tableRow, s.rowBar]} accessible
                  accessibilityLabel={t('scoring.result.careerPlayerA11y', {
                    name: line.playerName,
                    highest: update.highestRun,
                    matches: update.totalMatches,
                    wickets: update.totalWickets,
                    avg: update.avg,
                  })}>
                  <Text style={[s.teamCellName, s.colTeam]} numberOfLines={1}>{line.playerName}</Text>
                  <Text style={[s.cellNum, s.colStat]}>{update.totalMatches}</Text>
                  <Text style={[s.cellNum, s.colStat]}>{update.totalWickets}</Text>
                  <Text style={[s.cellNum, s.colStat]}>{update.avg}</Text>
                  <Text style={[s.cellStrong, s.colPts]}>{update.highestRun}</Text>
                </View>
              ))}
            </View>
          ) : null}
          <ScorerNotice>{t(careers.length > 0 ? 'scoring.result.careerLinkedNotice' : 'scoring.result.careerGuestNotice')}</ScorerNotice>
        </View>
      ) : null}
    </ScorerFrame>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  bleedTabs: { marginHorizontal: -sizes.gutter },
  section: { gap: spacing.md },
  sectionTitle: { ...typography.headlineMd, color: c.text },
  tableFlat: { backgroundColor: c.surface, borderRadius: radius.lg, paddingHorizontal: sizes.cardPaddingTight, ...shadows.card },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, gap: spacing.sm },
  tableHead: { borderBottomWidth: 1, borderBottomColor: c.border },
  rowBar: { borderBottomWidth: 1, borderBottomColor: c.border },
  headCell: { ...typography.labelSm, color: c.textMuted },
  colTeam: { flex: 1, minWidth: 0 }, colStat: { width: dp(44), textAlign: 'right' }, colPts: { width: dp(48), textAlign: 'right' },
  teamCellName: { ...typography.labelMd, flexShrink: 1, color: c.text },
  cellNum: { ...typography.bodyMd, color: c.text, fontVariant: ['tabular-nums'] },
  cellStrong: { ...typography.headlineMd, color: c.text, fontVariant: ['tabular-nums'] },
});
