import { Fragment, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { InitialsAvatar, Text } from '@/components/ui';
import { countLabel } from '@/features/match/utils/live-view';
import { getLocale, translate, useTranslation, type Locale } from '@/i18n';
import { resolveTone } from '@/lib/avatar-tone';
import { avatarGradients, dp, radius, sp, spacing, typography, useTheme } from '@/theme';

import { formatMatchResult } from '../data/match-result';
import { sideScoreText } from '../engine/innings-list';
import { ballsLeft } from '../engine/match-days';
import { matchOutcome } from '../engine/match-outcome';
import { oversLabel } from '../engine/score-delivery';
import { standingText } from '../result/standing';
import { teamCodes } from '../setup-defaults';
import type { ScoreState } from '../types';

/** What the batting side still needs, or how the match ended once it has. */
export function chaseLabel(score: ScoreState, locale: Locale = getLocale()) {
  const result = formatMatchResult(score, locale);
  if (result) return result;
  if (score.target === null && score.matchDays !== null) return standingText(score, locale);
  if (score.target === null) {
    return `${countLabel(score.oversLimit, 'over', locale)} · ${translate(locale, 'scoring.pad.innings1')}`;
  }
  return translate(locale, 'scoring.summary.needFrom', {
    need: Math.max(0, score.target - score.runs),
    left: ballsLeft(score),
  });
}

/** Runs per six legal balls, with two decimals; 0.00 before the first legal ball. */
export const runRate = (runs: number, balls: number) => (balls > 0 ? ((runs / balls) * 6).toFixed(2) : '0.00');

/** Fixed scoreboard ink: the card is always the team's deep colour, in light and dark. */
export const INK = '#FFFFFF';
export const INK_SOFT = 'rgba(255, 255, 255, 0.82)';
const NIGHT = '#0E0E12';

const COUNT_MS = 650;

/** Counts up to a higher total step by step and lifts the figure from just below; undo and reduced motion jump straight there. */
function useRisingScore(value: number) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const lift = useSharedValue(0);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (reduced || value <= start) { setShown(value); return; }
    lift.value = withSequence(withTiming(dp(10), { duration: 0 }), withSpring(0, { damping: 14, stiffness: 120 }));
    const began = Date.now();
    let frame = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - began) / COUNT_MS);
      setShown(Math.round(start + (value - start) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced, lift]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value }] }));
  return { shown, style };
}

/** "A vs B" above a compact scoreboard in the batting side's colour: its logo and name, score with overs, the chase, then the rates. */
export function ScoreSummary({ score }: { score: ScoreState }) {
  const { t, locale } = useTranslation();
  const { colors } = useTheme();
  const team = score.teams[score.battingTeam];
  const runs = useRisingScore(score.runs);
  const remaining = ballsLeft(score);
  const decided = matchOutcome(score) !== null;
  const test = score.matchDays !== null;
  const chasing = score.target !== null && !decided;
  const totals = test && score.pastInnings.length > 0
    ? teamCodes.flatMap((code) => { const text = sideScoreText(score, code); return text ? [`${score.teams[code].short} ${text}`] : []; }).join(' · ') : null;
  const rate = score.target !== null && remaining > 0 ? ((Math.max(0, score.target - score.runs) / remaining) * 6).toFixed(2) : '0.00';
  // Chases need no pill: RRR, target and balls left already say it. Test innings without a target keep the lead/trail line.
  const pill = !decided && test && !chasing ? chaseLabel(score, locale) : null;
  const stats = [
    { label: t('scoring.summary.crr'), value: runRate(score.runs, score.balls) },
    ...(chasing ? [{ label: t('scoring.summary.rrr'), value: rate }, { label: t('scoring.summary.target'), value: score.target ?? 0 }] : []),
    ...(test ? [] : [{ label: t('scoring.summary.ballsLeft'), value: remaining }]),
  ];
  const deep = avatarGradients[resolveTone(team.tone, team.short)][2];
  // Native gradient sizes with the card on both platforms; the solid colour is the fallback.
  return <View style={s.wrap}>
    {/* Both sides in setup order, above the card: the batting side larger in full text colour, the other small and muted. */}
    <View style={s.matchup}>{teamCodes.map((code, i) => <Fragment key={code}>
      {i > 0 ? <Text style={[s.versus, { color: colors.textMuted }]}>{t('matchCard.versus')}</Text> : null}
      <Text style={code === score.battingTeam ? [s.batting, { color: colors.text }] : [s.fielding, { color: colors.textMuted }]} numberOfLines={1}>{score.teams[code].name}</Text>
    </Fragment>)}</View>
    {/* Native gradient sizes with the card on both platforms; the solid colour is the fallback. */}
    <View style={[s.card, { backgroundColor: deep, experimental_backgroundImage: `linear-gradient(135deg, ${deep} 25%, ${NIGHT} 100%)` }]}
      accessibilityLiveRegion="polite">
      <View style={s.row}>
        <InitialsAvatar label={team.short} tone={team.tone} imageUri={team.avatarUri} size={dp(28)} borderColor={INK_SOFT} borderWidth={1} />
        <Text style={s.teamName} numberOfLines={1}>{team.name}</Text>
      </View>
      <View style={s.row}>
        <Animated.View style={runs.style}>
          <Text style={s.score} accessibilityLabel={`${score.runs}/${score.wickets}, ${t('scoring.summary.overs')} ${oversLabel(score.balls)}`}>
            {runs.shown}/{score.wickets}<Text style={s.overs}>  ({oversLabel(score.balls)})</Text>
          </Text>
        </Animated.View>
        {pill ? <View style={s.pill}><Text style={s.pillText} numberOfLines={2}>{pill}</Text></View> : null}
      </View>
      {totals ? <Text style={s.soft}>{totals}</Text> : null}
      <View style={s.stats}>{stats.map((stat) => <Text key={stat.label} style={s.soft}>{stat.label} <Text style={s.strong}>{stat.value}</Text></Text>)}</View>
    </View>
  </View>;
}
const s = StyleSheet.create({
  wrap: { gap: spacing.sm },
  card: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  matchup: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  batting: { ...typography.headlineLg, flexShrink: 1 },
  fielding: { ...typography.labelMd, flexShrink: 1 },
  versus: typography.labelSm,
  teamName: { ...typography.headlineMd, flex: 1, color: INK },
  score: { ...typography.displayMd, fontSize: sp(36), lineHeight: sp(42), color: INK, fontVariant: ['tabular-nums'] },
  overs: { ...typography.headlineMd, color: INK_SOFT, letterSpacing: 0 },
  pill: { flexShrink: 1, marginLeft: 'auto', paddingHorizontal: spacing.md, paddingVertical: dp(6), borderRadius: radius.pill, backgroundColor: 'rgba(255, 255, 255, 0.16)' },
  pillText: { ...typography.labelSm, color: INK, textAlign: 'right' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.xs },
  soft: { ...typography.labelSm, color: INK_SOFT, fontVariant: ['tabular-nums'] },
  strong: { ...typography.labelMd, color: INK, fontVariant: ['tabular-nums'] },
});
