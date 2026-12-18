import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { countLabel } from '@/features/match/utils/live-view';
import { useTranslation } from '@/i18n';
import { spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { OpeningPlayers, normalizeOpeners } from './components/opening-players';
import { PlayingXiEditor } from './components/playing-xi-editor';
import { ScorerFrame, ScorerHeader, ScorerNotice } from './components/scorer-ui';
import { StepHeader } from './components/setup/setup-parts';
import { TossPicker } from './components/setup/toss-picker';
import { SwitchRow } from './components/switch-row';
import { createInnings } from './engine/create-innings';
import { awaitingInnings, battingLead, canEnforceFollowOn, nextTarget } from './engine/match-outcome';
import { standingText } from './result/standing';
import { battingFirst, otherTeam, playerName } from '@/features/scoring/setup-defaults';
import { localEventId, useScorer } from './scorer-provider';
import type { MatchSetup } from './types';
import { useScorerRoutes } from './use-scorer-routes';

/**
 * Before the first ball: the toss as a face-off, the playing sides, the openers and the scoring options, numbered in the
 * order they are settled, with a one-line summary of who opens above the start button.
 */
export function ScorerSetupScreen() {
  const { setup, score, dispatch, fixtureRef } = useScorer();
  const tournament = fixtureRef?.startsWith('tournament-') ?? false;
  const routes = useScorerRoutes();
  const s = useThemedStyles(styles);
  const { t, locale } = useTranslation();
  const [followOn, setFollowOn] = useState(false);
  const teams = setup.teams;
  // Another innings follows the one just finished: the chase, or any of the later innings of a Test.
  const chase = score !== null && awaitingInnings(score);
  const canFollowOn = chase && canEnforceFollowOn(score);
  const batting = !chase ? battingFirst(setup) : canFollowOn && followOn ? score.battingTeam : score.bowlingTeam;
  const target = chase ? nextTarget(score) : null;
  const normalized = normalizeOpeners(setup, batting);
  const configure = (value: MatchSetup) => dispatch({ type: 'setup', value: normalizeOpeners(value, chase ? batting : battingFirst(value)) });
  const start = () => {
    try {
      createInnings(normalized, chase ? score : undefined);
      dispatch({ type: 'setup', value: normalized });
      dispatch({ type: 'start', id: localEventId() });
      routes.replace(chase ? 'pad' : 'intro');
    } catch (error) {
      Alert.alert(t('scoring.setup.alertTitle'), error instanceof Error ? error.message : t('scoring.setup.alertFallback'));
    }
  };
  if (score && !chase) return <ScorerFrame>
    <ScorerHeader title={t(score.complete ? 'scoring.setup.completeTitle' : 'scoring.setup.inProgressTitle')} onBack={routes.back} />
    <ScorerNotice>{t(score.complete ? 'scoring.setup.completeNotice' : 'scoring.setup.resumeNotice')}</ScorerNotice>
    <Button label={t(score.complete ? 'scoring.setup.viewFinalScore' : 'scoring.setup.resumeScoring')} onPress={() => routes.replace('pad')} />
  </ScorerFrame>;

  const decision = t(setup.decision === 'bat' ? 'match.toss.decisionBat' : 'match.toss.decisionBowl');
  const askToss = !chase && !setup.preset;
  const xiSize = askToss && !tournament ? setup.playersPerSide : null;
  const openersStep = 1 + Number(askToss) + Number(xiSize !== null);
  const summary = t('scoring.setup.summary', {
    striker: playerName(normalized, normalized.strikerId), nonStriker: playerName(normalized, normalized.nonStrikerId),
    bowler: playerName(normalized, normalized.bowlerId),
  });
  const footer = <View>
    <Text style={s.summary} numberOfLines={2} accessibilityLiveRegion="polite">{summary}</Text>
    <Button label={!chase ? t('scoring.setup.startMatch') : score.matchDays === null ? t('scoring.setup.startSecondInnings')
      : t('testMatch.startInnings', { number: score.innings + 1 })} onPress={start} />
  </View>;

  return <ScorerFrame footer={footer}>
    <ScorerHeader title={t(chase ? (target !== null ? 'scoring.setup.chaseTitle' : 'testMatch.nextInningsTitle') : setup.preset ? 'scoring.setup.openersTitle' : 'scoring.setup.setupTitle')} subtitle={setup.title} onBack={chase ? routes.toPad : routes.leave} />
    {chase ? <ScorerNotice>{target !== null ? t('scoring.setup.chaseNotice', { team: teams[batting].team.name, runs: target })
      : standingText(score, locale)}</ScorerNotice> : null}
    {canFollowOn ? <SwitchRow title={t('testMatch.followOnTitle')} value={followOn} onChange={setFollowOn}
      detail={t('testMatch.followOnDetail', { team: score.teams[score.battingTeam].name, runsText: countLabel(-battingLead(score), 'run', locale) })} /> : null}
    {setup.preset && !chase ? <ScorerNotice>{t('scoring.setup.presetNotice', { tossTeam: teams[setup.tossWinner].team.name, decision, battingTeam: teams[batting].team.name })}</ScorerNotice> : null}
    {askToss ? <>
      <StepHeader step={1} title={t('scoring.setup.tossStep')} detail={t('scoring.setup.tossDetail')} />
      <TossPicker setup={setup} batting={batting} onChange={configure} />
    </> : null}
    {xiSize !== null ? <>
      <StepHeader step={2} title={t('scoring.xi.title')} detail={t('scoring.xi.detail', { size: xiSize })} />
      <PlayingXiEditor size={xiSize} setup={normalized} onChange={configure} />
    </> : null}
    <StepHeader step={openersStep} title={t('scoring.openers.section')}
      detail={t('scoring.openers.detail', { batting: teams[batting].team.name, bowling: teams[otherTeam(batting)].team.name })} />
    <OpeningPlayers setup={normalized} batting={batting} onChange={configure} />
    <StepHeader step={openersStep + 1} title={t('scoring.setup.optionsStep')} />
    <SwitchRow title={t('scoring.setup.recordShotsTitle')} detail={t('scoring.setup.recordShotsDetail')} value={setup.recordShots}
      onChange={(recordShots) => configure({ ...normalized, recordShots })} />
  </ScorerFrame>;
}

const styles = (c: Palette) => StyleSheet.create({
  summary: { ...typography.bodySm, color: c.textMuted, textAlign: 'center', marginBottom: spacing.sm },
});
