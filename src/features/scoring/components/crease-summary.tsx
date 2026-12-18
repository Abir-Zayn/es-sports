import ArrowUpDown from 'lucide-react-native/icons/arrow-up-down';
import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { BatIcon, CricketBallIcon } from '@/components/navigation/create-icons';
import { Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, sp, shadows, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { oversLabel } from '../engine/score-delivery';
import type { ScoreState } from '../types';
import { OverBalls } from './over-balls';

const strikeRate = (runs: number, balls: number) => (balls > 0 ? ((runs / balls) * 100).toFixed(1) : '0.0');
const economy = (runs: number, balls: number) => (balls > 0 ? ((runs / balls) * 6).toFixed(2) : '0.00');

/** One card: both batters (striker on peach with the bat), the bowler's figures, this over's balls, then any footer. */
export function CreaseSummary({ score, onSwap, disabled, children }: { score: ScoreState; onSwap: () => void; disabled: boolean; children?: ReactNode }) {
  const s = useThemedStyles(styles);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const bowler = score.bowlers[score.bowlerId];
  const batter = (id: string, onStrike: boolean) => {
    const b = score.batters[id];
    return <View style={[s.row, onStrike && s.striker]}>
      <View style={s.icon}>{onStrike ? <BatIcon size={dp(18)} /> : null}</View>
      <View style={s.text}>
        <Text style={[s.name, !onStrike && s.muted]} numberOfLines={1}>{b.name}</Text>
        <Text muted style={s.detail}>SR {strikeRate(b.runs, b.balls)} · {b.fours}×4 · {b.sixes}×6</Text>
      </View>
      <Text style={[s.runs, !onStrike && s.muted]}>{b.runs}<Text muted style={s.detail}> ({b.balls})</Text></Text>
    </View>;
  };
  return <View style={s.card}>
    <View style={s.header}>
      <Text muted style={s.caption}>{t('match.live.batterHeading')}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={t('scoring.pad.swapBattersA11y')} disabled={disabled}
        accessibilityState={{ disabled }} hitSlop={sizes.hitSlop} onPress={onSwap}
        style={({ pressed }) => [s.swap, disabled && s.disabled, pressed && s.pressed]}>
        <ArrowUpDown size={sizes.iconSmall} color={colors.text} />
      </Pressable>
    </View>
    {batter(score.strikerId, true)}
    {batter(score.nonStrikerId, false)}
    <View style={s.divider} />
    <View style={s.row}>
      <View style={s.icon}><CricketBallIcon size={dp(16)} /></View>
      <View style={s.text}>
        <Text muted style={s.caption}>{t('match.live.bowlerHeading')}</Text>
        <Text style={s.name} numberOfLines={1}>{bowler.name}</Text>
      </View>
      <Text muted style={s.figures}>{t('scoring.pad.bowlerStats', { overs: oversLabel(bowler.balls), maidens: bowler.maidens, runs: bowler.runs, wickets: bowler.wickets, econ: economy(bowler.runs, bowler.balls) })}</Text>
    </View>
    <View style={s.over}><OverBalls deliveries={score.currentOver} number={Math.floor(score.balls / 6) + 1} /></View>
    {/* Scorer settings and hand-over live at the foot of this card, so the screen keeps two containers. */}
    {Children.toArray(children).length ? <><View style={s.divider} /><View style={s.foot}>{children}</View></> : null}
  </View>;
}
const styles = (c: Palette) => StyleSheet.create({
  card: { padding: spacing.sm, gap: spacing.xs, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border, ...shadows.card },
  // Caption starts where the names do: row padding + icon column + gap.
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: spacing.md * 2 + dp(20), paddingRight: spacing.xs },
  caption: typography.labelUppercase,
  swap: { width: sizes.iconButton, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: c.surfaceRaised },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.md, borderRadius: radius.md },
  // Striker gets the peach "selected" surface and the bat, so the eye lands on who faces next.
  striker: { backgroundColor: c.primarySoft },
  icon: { width: dp(20), alignItems: 'center' },
  text: { flex: 1, minWidth: 0, gap: spacing.xs },
  name: { ...typography.labelMd, fontSize: typography.headlineMd.fontSize, flexShrink: 1 },
  muted: { color: c.textMuted },
  runs: { ...typography.headlineLg, fontSize: sp(24), lineHeight: sp(30), fontVariant: ['tabular-nums'] },
  detail: { ...typography.bodySm, fontVariant: ['tabular-nums'] },
  figures: { ...typography.labelMd, fontVariant: ['tabular-nums'], textAlign: 'right' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginHorizontal: spacing.md },
  over: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  foot: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  disabled: { opacity: 0.4 }, pressed: { transform: [{ scale: 0.95 }] },
});
