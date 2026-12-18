import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';

import { Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, shadows, sizes, spacing, sp, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { ScoreState } from '../types';
import { inningsTitle } from './innings-sides';
import type { SummaryInnings } from './summary-data';

const HEIGHT = dp(180);
const PAD = { left: dp(30), right: dp(8), top: dp(8), bottom: dp(22) };

/** A tick step that gives about four gridlines: 5, 10, 20, 25, 50... */
const stepFor = (max: number) => [5, 10, 20, 25, 50, 100, 200].find((s) => max / s <= 4) ?? 500;

/** Runs as the overs went by, one line per innings, a dot where each wicket fell. The steeper line scored faster. */
export function WormChart({ innings, teams }: { innings: SummaryInnings[]; teams: ScoreState['teams'] }) {
  const { colors } = useTheme();
  const s = useThemedStyles(styles);
  const { t, locale } = useTranslation();
  const [width, setWidth] = useState(0);
  const palette = [colors.primary, colors.info];
  const colorOf = (i: number) => palette[innings[i].side.code === innings[0].side.code ? 0 : 1];
  const maxOvers = Math.max(1, ...innings.map((i) => Math.ceil(i.side.balls / 6)));
  const yStep = stepFor(Math.max(1, ...innings.map((i) => i.side.runs)));
  const maxRuns = Math.ceil(Math.max(1, ...innings.map((i) => i.side.runs)) / yStep) * yStep;
  const xStep = stepFor(maxOvers);
  const plotW = Math.max(0, width - PAD.left - PAD.right);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (balls: number) => PAD.left + (balls / 6 / maxOvers) * plotW;
  const y = (runs: number) => PAD.top + plotH - (runs / maxRuns) * plotH;
  const yTicks = Array.from({ length: maxRuns / yStep + 1 }, (_, i) => i * yStep);
  const xTicks = Array.from({ length: Math.floor(maxOvers / xStep) + 1 }, (_, i) => i * xStep);
  const summary = innings.map((i) => `${teams[i.side.code].name}: ${i.side.runs}/${i.side.wickets}`).join('. ');

  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.title}>{t('scoring.result.wormTitle')}</Text>
      <View accessible accessibilityRole="image" accessibilityLabel={summary} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {yTicks.map((v) => (
              <Line key={`y${v}`} x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke={colors.border} strokeWidth={1} />
            ))}
            {yTicks.map((v) => (
              <SvgText key={`yl${v}`} x={PAD.left - dp(6)} y={y(v) + dp(4)} fontSize={sp(10)} fill={colors.textMuted} textAnchor="end">{v}</SvgText>
            ))}
            {xTicks.map((v) => (
              <SvgText key={`xl${v}`} x={x(v * 6)} y={HEIGHT - dp(6)} fontSize={sp(10)} fill={colors.textMuted} textAnchor="middle">{v}</SvgText>
            ))}
            {innings.map((inn, i) => (
              <Polyline key={inn.side.id} points={inn.worm.map((p) => `${x(p.balls)},${y(p.runs)}`).join(' ')} fill="none"
                stroke={colorOf(i)} strokeWidth={2.5} strokeLinejoin="round" strokeDasharray={inn.side.nth === 2 ? '6 4' : undefined} />
            ))}
            {innings.flatMap((inn, i) => inn.wicketPoints.map((p, w) => (
              <Circle key={`${inn.side.id}w${w}`} cx={x(p.balls)} cy={y(p.runs)} r={dp(3.5)} fill={colors.surface} stroke={colorOf(i)} strokeWidth={2} />
            )))}
          </Svg>
        ) : <View style={{ height: HEIGHT }} />}
      </View>
      <View style={s.legend}>
        {innings.map((inn, i) => (
          <View key={inn.side.id} style={s.legendItem}>
            <View style={[s.swatch, { backgroundColor: colorOf(i) }, inn.side.nth === 2 && s.swatchDashed]} />
            <Text style={s.legendText} numberOfLines={1}>{inningsTitle(inn.side, innings.map((n) => n.side), teams[inn.side.code].name, locale)}</Text>
          </View>
        ))}
        <Text muted style={s.axis}>{t('scoring.result.wormAxis')}</Text>
      </View>
    </View>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  card: { backgroundColor: c.surface, borderRadius: radius.lg, padding: sizes.cardPaddingTight, gap: spacing.md, ...shadows.card },
  title: { ...typography.headlineMd, color: c.text },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.lg, rowGap: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '100%' },
  swatch: { width: dp(14), height: dp(3), borderRadius: radius.pill },
  swatchDashed: { opacity: 0.6 },
  legendText: { ...typography.labelSm, color: c.text, flexShrink: 1 },
  axis: { ...typography.labelSm, marginLeft: 'auto' },
});
