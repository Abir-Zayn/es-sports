import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { countLabel } from '@/features/match/utils/live-view';
import { useTranslation } from '@/i18n';
import { dp, radius, shadows, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { OverBalls } from './components/over-balls';
import { chaseLabel } from './components/score-summary';
import { ScorerFrame, ScorerNotice, ScorerSection } from './components/scorer-ui';
import { bowledIn, bowlerQuota, bowlersKeepingMinimum, chooseBowler, eligibleBowlers, fielders, oversLabel, oversOwed } from './engine/score-delivery';
import { localEventId, useScorer } from './scorer-provider';
import { useScorerRoutes } from './use-scorer-routes';

export function EndOfOverScreen() {
  const { score, dispatch } = useScorer();
  const routes = useScorerRoutes();
  const s = useThemedStyles(styles);
  const { t, locale } = useTranslation();
  const eligible = score ? eligibleBowlers(score) : [];
  // With a minimum set, whoever still owes overs is suggested first.
  const keeping = score ? bowlersKeepingMinimum(score) : [];
  const suggested = keeping.find((b) => score && oversOwed(score, b) > 0) ?? keeping.find((b) => b.balls > 0 && b.role.includes('rounder')) ?? keeping[0];
  const [bowlerId, setBowlerId] = useState(suggested?.id ?? '');
  const [showAll, setShowAll] = useState(false);
  if (!score?.lastOver || !score.awaitingBowler) return <ScorerFrame>
    <ScorerNotice>{t(score?.complete ? 'scoring.over.inningsFinished' : 'scoring.over.finishSix')}</ScorerNotice>
    <Button label={t('scoring.wicket.backToScoring')} onPress={() => routes.replace('pad')} />
  </ScorerFrame>;
  const last = score.lastOver;
  const begin = () => {
    try {
      chooseBowler(score, bowlerId);
      dispatch({ type: 'bowler', playerId: bowlerId, id: localEventId() });
      routes.toPad();
    } catch (error) {
      Alert.alert(t('scoring.over.alertTitle'), error instanceof Error ? error.message : t('scoring.over.alertFallback'));
    }
  };
  const start = () => {
    // Someone who may not bowl at all gets the usual refusal from `begin`.
    if (keeping.some((b) => b.id === bowlerId) || !eligible.some((b) => b.id === bowlerId)) { begin(); return; }
    // Allowed, as a bowler can be injured or the captain may have no choice, but never by accident.
    const short = Object.values(score.bowlers).filter((b) => b.id !== bowlerId && oversOwed(score, b) > 0).map((b) => b.name);
    const name = score.bowlers[bowlerId].name;
    Alert.alert(t('scoring.over.shortTitle'), t('scoring.over.shortMessage', { min: score.minOversPerBowler ?? 0, name, short: short.join(', ') || name }), [
      { text: t('scoring.over.shortCancel'), style: 'cancel' },
      { text: t('scoring.over.shortConfirm'), onPress: begin },
    ]);
  };
  const justBowled = bowledIn(last);
  const bowlers = fielders(score)
    .filter((b) => showAll || b.balls > 0 || /Bowler|rounder/.test(b.role))
    .sort((a, b) => {
      const order = (id: string) => justBowled.has(id) ? 3 : score.bowlers[id].balls + 6 > bowlerQuota(score) ? 4 :
        id === suggested?.id ? 0 : score.bowlers[id].balls > 0 ? 1 : 2;
      return order(a.id) - order(b.id);
    });
  return <ScorerFrame footer={<>
    <Button label={t('scoring.over.startButton', { number: last.number + 1, bowler: bowlerId ? ` · ${score.bowlers[bowlerId].name.split(' ')[0]}` : '' })}
      disabled={!bowlerId} onPress={start} />
    <Button label={t('scoring.wicket.backToScoring')} variant="ghost" onPress={routes.toPad} />
  </>}>
    <View style={s.summary}>
      <View style={s.heading}>
        <Text accessibilityRole="header" style={s.title}>{t('scoring.over.doneTitle', { number: last.number })}</Text>
        <Text style={s.runs}>{countLabel(last.runs, 'run', locale)}</Text>
      </View>
      <OverBalls deliveries={last.deliveries} showEmpty={false} />
      <Text muted style={s.caption}>{score.battingTeam} {score.runs}/{score.wickets} ({oversLabel(score.balls)}) · <Text style={s.link}>{chaseLabel(score, locale)}</Text></Text>
    </View>
    {score.day > 1 && score.dayOvers === 0 ? <ScorerNotice>{t('testMatch.stumps', { day: score.day - 1, next: score.day })}</ScorerNotice> : null}
    <View style={s.ends}><Text style={s.link}>⇄</Text><Text style={s.caption}>{t('scoring.over.endsChanged')} <Text style={s.bold}>{score.batters[score.strikerId].name}</Text> {t('scoring.over.onStrike')}</Text></View>
    <ScorerSection title={t('scoring.over.nextBowler', { number: last.number + 1 })}>
      <View style={s.list}>{bowlers.map((bowler) => {
        const previous = justBowled.has(bowler.id);
        const quotaDone = bowler.balls + 6 > bowlerQuota(score);
        const disabled = !eligible.some((b) => b.id === bowler.id);
        const selected = bowlerId === bowler.id;
        const left = Math.floor((bowlerQuota(score) - bowler.balls) / 6);
        const owed = oversOwed(score, bowler);
        const statusA11y = previous ? t('scoring.over.justBowled') : owed > 0 ? t('scoring.over.owedA11y', { count: owed }) : quotaDone ? t('scoring.over.quotaDone') : score.oversPerBowler === null ? t('scoring.over.noLimit') : t('scoring.over.oversLeftA11y', { count: left });
        const statusShort = previous ? t('scoring.over.justBowled') : owed > 0 ? t('scoring.over.owedShort', { count: owed }) : quotaDone ? t('scoring.over.quotaDone') : score.oversPerBowler === null ? t('scoring.over.noLimit') : left === 1 ? t('scoring.over.overLeftOne', { count: left }) : t('scoring.over.oversLeftShort', { count: left });
        return <Pressable key={bowler.id} accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }}
          accessibilityLabel={t('scoring.over.bowlerA11y', { name: bowler.name, status: statusA11y })}
          disabled={disabled} onPress={() => setBowlerId(bowler.id)}
          style={({ pressed }) => [s.bowler, selected && s.selected, disabled && s.disabled, pressed && s.pressed]}>
          <View style={[s.radio, selected && s.radioSelected]}>{selected ? <View style={s.dot} /> : null}</View>
          <View style={s.nameWrap}><Text style={s.name}>{bowler.name}</Text><Text muted style={s.caption}>
            {bowler.balls ? t('scoring.over.bowlerStats', { overs: oversLabel(bowler.balls), runs: bowler.runs, wickets: bowler.wickets }) : t('scoring.over.yetToBowl')}</Text></View>
          <Text muted style={[s.left, disabled && s.unavailable]}>{statusShort}</Text>
        </Pressable>;
      })}</View>
      <Button label={t(showAll ? 'scoring.over.showBowlers' : 'scoring.over.showAllXi')} variant="ghost" size="compact" onPress={() => setShowAll((value) => !value)} />
    </ScorerSection>
  </ScorerFrame>;
}
const styles = (c: Palette) => StyleSheet.create({
  summary: { padding: sizes.cardPadding, borderRadius: radius.lg, backgroundColor: c.surface, ...shadows.card, gap: spacing.lg },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
  title: typography.displayMd, runs: { ...typography.headlineLg, fontVariant: ['tabular-nums'] },
  caption: typography.bodyMd, link: { color: c.link }, bold: { color: c.text },
  ends: { padding: spacing.lg, flexDirection: 'row', gap: spacing.md, borderRadius: radius.lg, backgroundColor: c.surface, ...shadows.card },
  list: { borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.surface, ...shadows.card },
  bowler: { minHeight: dp(64), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: sizes.cardPaddingTight, borderBottomWidth: 1, borderBottomColor: c.border },
  selected: { backgroundColor: c.primarySoft }, disabled: { opacity: 0.4 }, pressed: { backgroundColor: c.surfaceRaised },
  radio: { width: dp(20), height: dp(20), borderRadius: radius.pill, borderWidth: 2, borderColor: c.outline, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: c.primary, backgroundColor: c.primary }, dot: { width: dp(8), height: dp(8), borderRadius: radius.pill, backgroundColor: c.primaryText },
  nameWrap: { flex: 1, gap: spacing.xs / 2 }, name: typography.labelMd,
  left: typography.labelSm, unavailable: { color: c.dangerSoftText },
});
