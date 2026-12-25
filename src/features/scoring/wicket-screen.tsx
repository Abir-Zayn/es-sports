import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet } from 'react-native';

import { Button, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { radius, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { ScorerChoice, ScorerFrame, ScorerGrid, ScorerHeader, ScorerNotice, ScorerSection } from './components/scorer-ui';
import { FielderPicker } from './components/fielder-picker';
import { allOutAt, applyDelivery, availableBatters, fielders, noOneLeftToBat, oversLabel, sixIsOut } from './engine/score-delivery';
import { localEventId, useScorer } from './scorer-provider';
import type { DeliveryInput, Dismissal } from './types';
import { useScorerRoutes } from './use-scorer-routes';

const dismissals: Dismissal[] = ['Bowled', 'Caught', 'LBW', 'Run out', 'Stumped', 'Hit wicket'];

const DISMISSAL_KEY: Record<Dismissal, 'scoring.wicket.dismissal.bowled' | 'scoring.wicket.dismissal.caught' | 'scoring.wicket.dismissal.lbw' | 'scoring.wicket.dismissal.runOut' | 'scoring.wicket.dismissal.stumped' | 'scoring.wicket.dismissal.caughtAndBowled' | 'scoring.wicket.dismissal.hitWicket' | 'scoring.wicket.dismissal.sixOut'> = {
  Bowled: 'scoring.wicket.dismissal.bowled',
  Caught: 'scoring.wicket.dismissal.caught',
  LBW: 'scoring.wicket.dismissal.lbw',
  'Run out': 'scoring.wicket.dismissal.runOut',
  Stumped: 'scoring.wicket.dismissal.stumped',
  'Caught & bowled': 'scoring.wicket.dismissal.caughtAndBowled',
  'Hit wicket': 'scoring.wicket.dismissal.hitWicket',
  'Six out': 'scoring.wicket.dismissal.sixOut',
};

export function WicketScreen() {
  const { score, dispatch, pendingShot } = useScorer();
  const routes = useScorerRoutes();
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  const [outId, setOutId] = useState(score?.strikerId ?? '');
  // The 6 key of a short-pitch match opens this screen with the six already chosen.
  const six = useLocalSearchParams<{ six?: string }>().six === '1' && !!score && sixIsOut(score);
  const [dismissal, setDismissal] = useState<Dismissal>(six ? 'Six out' : score?.freeHit ? 'Run out' : 'Caught');
  const available = score ? availableBatters(score) : [];
  const [nextBatterId, setNextBatterId] = useState(available[0]?.id ?? '');
  const onField = score ? fielders(score) : [];
  const [fielderId, setFielderId] = useState((onField.find((p) => p.role.includes('rounder')) ?? onField[0])?.id ?? '');
  const [completedRuns, setCompletedRuns] = useState(0);
  if (!score || score.complete || score.awaitingBowler || pendingShot) return <ScorerFrame>
    <ScorerNotice>{t('scoring.wicket.returnNotice')}</ScorerNotice><Button label={t('scoring.wicket.backToScoring')} onPress={() => routes.replace('pad')} />
  </ScorerFrame>;
  const needsFielder = ['Caught', 'Stumped', 'Run out'].includes(dismissal);
  const input: DeliveryInput = { kind: 'wicket', runs: dismissal === 'Run out' ? completedRuns : 0, outId, dismissal,
    nextBatterId: nextBatterId || undefined, fielderId: needsFielder ? fielderId : undefined };
  const confirm = () => {
    try {
      const id = localEventId();
      const next = applyDelivery(score, input, id);
      dispatch({ type: 'delivery', input, id });
      if (next.awaitingBowler) routes.replace('over'); else routes.back();
    } catch (error) {
      Alert.alert(t('scoring.wicket.alertTitle'), error instanceof Error ? error.message : t('scoring.wicket.alertFallback'));
    }
  };
  // Sections are headed rows of equal tiles: who, how, runs completed (run out), by whom, next batter.
  return <ScorerFrame footer={<>
    <Pressable accessibilityRole="button" accessibilityLabel={t('scoring.wicket.confirm')} onPress={confirm} style={({ pressed }) => [s.confirm, pressed && s.pressed]}>
      <Text style={s.confirmText}>{t('scoring.wicket.confirm')}</Text></Pressable>
  </>}>
    <ScorerHeader centered title={t('scoring.wicket.title')} subtitle={t('scoring.wicket.subtitle', { ball: oversLabel(score.balls + 1), bowler: score.bowlers[score.bowlerId].name })} onBack={routes.back} />
    <ScorerSection title={t('scoring.wicket.whoOut')}><ScorerGrid columns={2}>
      {[score.strikerId, score.nonStrikerId].map((id) => <ScorerChoice key={id} label={score.batters[id].name} selected={outId === id} danger
        detail={t('scoring.wicket.batterDetail', {
          runs: score.batters[id].runs,
          balls: score.batters[id].balls,
          strike: id === score.strikerId ? t('scoring.wicket.onStrikeSuffix') : '',
        })}
        onPress={() => { setOutId(id); if (id !== score.strikerId) setDismissal('Run out'); }} />)}
    </ScorerGrid></ScorerSection>
    <ScorerSection title={t('scoring.wicket.how')}><ScorerGrid columns={3}>{(score.shortPitch ? [...dismissals, 'Six out' as const] : dismissals).map((value) =>
      <ScorerChoice key={value} center label={t(DISMISSAL_KEY[value])} selected={dismissal === value}
        disabled={(score.freeHit || outId !== score.strikerId) && value !== 'Run out'}
        onPress={() => setDismissal(value)} />)}</ScorerGrid>
      {score.freeHit ? <Text style={s.freeHit}>{t('scoring.wicket.freeHitOnlyRunOut')}</Text> : null}
    </ScorerSection>
    {dismissal === 'Run out' ? <ScorerSection title={t('scoring.wicket.runsCompleted')}><ScorerGrid columns={4}>
      {[0, 1, 2, 3].map((n) => <ScorerChoice key={n} center label={String(n)} selected={completedRuns === n} onPress={() => setCompletedRuns(n)} />)}
    </ScorerGrid></ScorerSection> : null}
    {needsFielder ? <ScorerSection title={t(dismissal === 'Caught' ? 'scoring.wicket.caughtBy' : dismissal === 'Stumped' ? 'scoring.wicket.stumpedBy' : 'scoring.wicket.runOutBy')}>
      <FielderPicker score={score} selected={fielderId} onSelect={setFielderId} />
    </ScorerSection> : null}
    {score.wickets < allOutAt(score) - 1 ? <ScorerSection title={t('scoring.wicket.nextBatter')}><ScorerGrid columns={2}>
      {available.map((p) => <ScorerChoice key={p.id} label={p.name} selected={nextBatterId === p.id} onPress={() => setNextBatterId(p.id)}
        detail={p.retired ? t('scoring.replace.retiredDetail', { runs: p.runs, balls: p.balls }) : undefined} />)}
      {noOneLeftToBat(score) ? <ScorerChoice key="none" label={t('scoring.replace.cannotReturn')} detail={t('scoring.replace.endInnings')}
        selected={nextBatterId === ''} onPress={() => setNextBatterId('')} /> : null}
    </ScorerGrid></ScorerSection> : null}
  </ScorerFrame>;
}
const styles = (c: Palette) => StyleSheet.create({
  freeHit: { ...typography.labelSm, color: c.accent, backgroundColor: c.accentSoft, alignSelf: 'flex-start', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, overflow: 'hidden' },
  confirm: { minHeight: sizes.control, borderRadius: radius.pill, backgroundColor: c.danger, alignItems: 'center', justifyContent: 'center' },
  confirmText: { ...typography.headlineMd, color: c.onLive }, pressed: { transform: [{ scale: 0.95 }] },
});
