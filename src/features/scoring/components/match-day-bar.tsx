import { Alert, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { radius, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { sideScoreText } from '../engine/innings-list';
import type { ScoreState } from '../types';

type Props = { score: ScoreState; disabled: boolean; onDeclare: () => void; onEndDay: () => void };

/** The two ways to stop a Test early, kept beside the keypad so they are always in view. Both ask first, as they end play. */
export function MatchDayActions({ score, disabled, onDeclare, onEndDay }: Props) {
  const { t } = useTranslation();
  if (score.matchDays === null) return null;
  const { day, matchDays: days } = score;
  const confirmDeclare = () => Alert.alert(t('testMatch.declareTitle'),
    t('testMatch.declareBody', { team: score.teams[score.battingTeam].name, score: sideScoreText(score, score.battingTeam) ?? '0/0' }),
    [{ text: t('common.cancel'), style: 'cancel' }, { text: t('testMatch.declare'), style: 'destructive', onPress: onDeclare }]);
  const confirmEndDay = () => Alert.alert(t('testMatch.endDayTitle', { day }),
    day < days ? t('testMatch.endDayBody', { next: day + 1 }) : t('testMatch.endMatchBody'),
    [{ text: t('common.cancel'), style: 'cancel' }, { text: t('testMatch.endDay'), style: 'destructive', onPress: onEndDay }]);
  return <View style={actionStyles.row}>
    {score.innings < 4 && !score.complete ? <View style={actionStyles.action}>
      <Button label={t('testMatch.declare')} variant="secondary" size="compact" disabled={disabled} onPress={confirmDeclare} />
    </View> : null}
    <View style={actionStyles.action}><Button label={t('testMatch.endDay')} variant="secondary" size="compact" disabled={disabled} onPress={confirmEndDay} /></View>
  </View>;
}

/** The day of a Test and how much of it is bowled. */
export function MatchDayBar({ score }: { score: ScoreState }) {
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  if (score.matchDays === null) return null;
  const { day, matchDays: days, dayOvers: bowled, oversLimit: overs } = score;
  // Drawn inside the players card, so it has no card of its own.
  return <View style={s.card}>
    <View style={s.head}>
      <Text accessibilityRole="header" style={s.title}>{t('testMatch.day', { day, days })}</Text>
      <Text muted style={s.caption}>{t('testMatch.dayOvers', { bowled, overs })}</Text>
    </View>
    <View style={s.track} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.fill, { width: `${Math.min(100, Math.round((bowled / overs) * 100))}%` }]} />
    </View>
  </View>;
}

const styles = (c: Palette) => StyleSheet.create({
  card: { gap: spacing.md, paddingVertical: spacing.sm },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.xs },
  title: { ...typography.headlineMd, color: c.text },
  caption: { ...typography.bodySm, fontVariant: ['tabular-nums'] },
  track: { height: sizes.progressBar, borderRadius: radius.pill, backgroundColor: c.border, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: c.primary },
});
const actionStyles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.md }, action: { flex: 1 } });
