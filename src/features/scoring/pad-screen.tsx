import Radio from 'lucide-react-native/icons/radio';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';

import { AppIconTile, Button, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { radius, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { CallOffButton, CalledOffPage } from './components/call-off';
import { CreaseSummary } from './components/crease-summary';
import { ExtrasSheet, type ExtraKind } from './components/extras-sheet';
import { MatchDayActions, MatchDayBar } from './components/match-day-bar';
import { ReplacementSheet, type Replacement } from './components/replacement-sheet';
import { ScoreSummary } from './components/score-summary';
import { ScorerFrame, ScorerHeader, ScorerNotice } from './components/scorer-ui';
import { ScoringKeypad } from './components/scoring-keypad';
import { SwitchRow } from './components/switch-row';
import { SyncBadge } from './components/sync-badge';
import { formatMatchResult } from './data/match-result';
import { awaitingInnings, nextTarget } from './engine/match-outcome';
import { applyDelivery, sixIsOut } from './engine/score-delivery';
import { HandoverSection } from './handover/components/handover-section';
import { localEventId, useScorer } from './scorer-provider';
import type { DeliveryInput } from './types';
import { useScorerRoutes } from './use-scorer-routes';

export function ScorerPadScreen() {
  const { score, setup, dispatch, history, pendingShot, sync, savedId, calledOff } = useScorer();
  const routes = useScorerRoutes();
  const s = useThemedStyles(styles);
  const { t, locale } = useTranslation();
  const [extra, setExtra] = useState<ExtraKind | null>(null);
  const [replacing, setReplacing] = useState<'batter' | 'bowler' | null>(null);
  if (calledOff) return <CalledOffPage />;
  if (!score) return <ScorerFrame><ScorerNotice>{t('scoring.pad.needSetup')}</ScorerNotice><Button label={t('scoring.pad.setUpMatch')} onPress={() => routes.replace('setup')} /></ScorerFrame>;
  const record = (input: DeliveryInput) => {
    try {
      const id = localEventId();
      const next = applyDelivery(score, input, id);
      dispatch({ type: 'delivery', input, id });
      setExtra(null);
      if (setup.recordShots && ['runs', 'no-ball'].includes(input.kind) && input.runs > 0) routes.push('shot');
      else if (next.awaitingBowler) routes.push('over');
    } catch (error) {
      Alert.alert(t('scoring.pad.recordErrorTitle'), error instanceof Error ? error.message : t('scoring.pad.recordErrorFallback'));
    }
  };
  const replace = (choice: Replacement) => {
    dispatch({ ...choice, id: localEventId() });
    setReplacing(null);
  };
  const undo = () => dispatch({ type: 'undo', id: localEventId() });
  const disabled = score.complete || score.awaitingBowler || pendingShot !== null;
  const unsaved = sync.status !== 'idle' || sync.pending > 0;
  const leave = () => unsaved
    ? Alert.alert(t('scoring.pad.stillSavingTitle'), t('scoring.pad.stillSavingBody'), [
      { text: t('scoring.pad.keepScoring'), style: 'cancel' }, { text: t('scoring.pad.leaveAnyway'), style: 'destructive', onPress: routes.leave },
    ])
    : routes.leave();
  const test = score.matchDays !== null;
  const more = awaitingInnings(score);
  const undoLabel = t(test ? 'testMatch.undo' : 'scoring.pad.undoLastBall');
  const dayActions = test && (more || !score.complete) ? <MatchDayActions score={score} disabled={pendingShot !== null}
    onDeclare={() => dispatch({ type: 'declare', id: localEventId() })} onEndDay={() => dispatch({ type: 'stumps', id: localEventId() })} /> : null;
  const controls = score.complete ? <>
    <Text style={s.result}>{more ? t('scoring.pad.inningsComplete') : formatMatchResult(score, locale) ?? t('match.matchComplete')}</Text>
    {more ? <Button label={t(nextTarget(score) !== null ? 'scoring.pad.setUpChase' : 'testMatch.nextInnings')} onPress={() => routes.replace('setup')} />
      : <Button label={t('scoring.pad.matchSummary')} onPress={() => routes.push('result')} />}
    <Button label={undoLabel} variant="secondary" disabled={!history.length} onPress={undo} />
  </> : pendingShot ? <>
    <Button label={t('scoring.pad.finishShot')} onPress={() => routes.push('shot')} />
    <Button label={undoLabel} variant="ghost" onPress={undo} />
  </> : score.awaitingBowler ? <>
    <Button label={t('scoring.pad.chooseNextBowler')} onPress={() => routes.push('over')} />
    <Button label={undoLabel} variant="ghost" onPress={undo} />
  </> : <ScoringKeypad disabled={disabled} canUndo={history.length > 0} onUndo={undo} onRuns={(runs) => runs === 6 && sixIsOut(score) ? routes.push('wicket', { six: '1' }) : record({ kind: 'runs', runs })}
    onWicket={() => routes.push('wicket')} onExtra={(label) => {
      if (label === 'DEAD') Alert.alert(t('scoring.pad.deadBallTitle'), t('scoring.pad.deadBallBody'));
      else setExtra(({ WD: 'wide', NB: 'no-ball', BYE: 'bye', LB: 'leg-bye' } as Record<string, ExtraKind>)[label]);
    }} />;
  return <ScorerFrame footer={<>{dayActions}{controls}</>}>
    <ScorerHeader centered title={t('scoring.pad.title')} subtitle={t(`scoring.pad.innings${score.innings}`)} onBack={leave}
      trailing={<AppIconTile icon={Radio} accessibilityLabel={t('scoring.pad.streamOverlayA11y')} onPress={() => routes.push('overlay')} />} />
    {/* Saving is silent; only a failure shows, as a tap-to-retry pill with the reason. */}
    {sync.status === 'error' ? <SyncBadge sync={sync} /> : null}
    {sync.status === 'error' && sync.error ? <ScorerNotice>{sync.error}</ScorerNotice> : null}
    <ScoreSummary score={score} />
    {score.freeHit ? <Text style={s.freeHit} accessibilityLiveRegion="polite">{t('scoring.pad.freeHitBanner')}</Text> : null}
    <CreaseSummary score={score} disabled={disabled} onSwap={() => dispatch({ type: 'swap', id: localEventId() })}>
      {!score.complete ? <View style={s.changes}>
        <View style={s.change}><Button label={t('scoring.replace.batterButton')} variant="secondary" size="compact" disabled={pendingShot !== null} onPress={() => setReplacing('batter')} /></View>
        <View style={s.change}><Button label={t('scoring.replace.bowlerButton')} variant="secondary" size="compact" disabled={disabled} onPress={() => setReplacing('bowler')} /></View>
      </View> : null}
      {dayActions ? <MatchDayBar score={score} /> : null}
      {!score.complete ? <SwitchRow flat
        title={t('scoring.pad.recordShotsTitle')}
        detail={t(setup.recordShots ? 'scoring.pad.recordShotsOn' : 'scoring.pad.recordShotsOff')}
        value={setup.recordShots}
        onChange={(value) => dispatch({ type: 'record-shots', value, id: localEventId() })} /> : null}
      {setup.preset
        ? <HandoverSection matchId={savedId} ready={!unsaved} onLeave={routes.leave} /> : null}
      {more || !score.complete ? <CallOffButton /> : null}
    </CreaseSummary>
    {extra ? <ExtrasSheet key={extra} kind={extra} onClose={() => setExtra(null)} onConfirm={record} /> : null}
    {replacing ? <ReplacementSheet key={replacing} kind={replacing} score={score} setup={setup} onClose={() => setReplacing(null)} onConfirm={replace} /> : null}
  </ScorerFrame>;
}
const styles = (c: Palette) => StyleSheet.create({
  freeHit: { ...typography.labelMd, color: c.accent, backgroundColor: c.accentSoft, borderRadius: radius.pill, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, alignSelf: 'center', overflow: 'hidden' },
  changes: { flexDirection: 'row', gap: spacing.sm }, change: { flex: 1 },
  result: { ...typography.headlineMd, textAlign: 'center' },
});
