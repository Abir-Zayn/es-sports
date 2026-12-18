import { StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { countLabel } from '@/features/match/utils/live-view';
import type { Partnership } from '@/features/match/types';
import { useTranslation } from '@/i18n';
import { dp, radius, shadows, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { ScoreState } from '../types';
import { inningsTitle } from './innings-sides';
import { inningsPairs, type SummaryInnings } from './summary-data';

/** Each wicket's stand as mirrored bars, first side growing left and second side right, on one scale. */
export function PartnershipsCompare({ innings, teams }: { innings: SummaryInnings[]; teams: ScoreState['teams'] }) {
  const s = useThemedStyles(styles);
  const { colors } = useTheme();
  const { t, locale } = useTranslation();
  const sides = innings.map((i) => i.side);
  if (innings.every((i) => i.partnerships.length === 0)) return null;
  const palette = [colors.primary, colors.info];

  const half = (p: Partnership | undefined, max: number, color: string, mirrored: boolean) => (
    <View style={[s.half, mirrored && s.halfMirrored]}
      {...(p ? { accessible: true, accessibilityLabel: t('match.scorecard.partnershipA11y', {
        wicket: p.wicket, pair: p.pair, runsText: countLabel(p.runs, 'run', locale), liveSuffix: '' }) } : {})}>
      {p ? (
        <>
          <Text muted style={[s.pair, mirrored && s.right]} numberOfLines={1}>{p.pair}</Text>
          <View style={[s.barRow, mirrored && s.barRowMirrored]}>
            <View style={[s.track, mirrored && s.trackMirrored]}>
              <View style={[s.bar, { backgroundColor: color, width: `${Math.max(4, Math.round((p.runs / max) * 100))}%` }]} />
            </View>
            <Text style={[s.runs, mirrored && s.right]}>{p.runs}</Text>
          </View>
        </>
      ) : null}
    </View>
  );

  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.title}>{t('match.scorecard.partnerships')}</Text>
      {inningsPairs(innings).map((pair) => {
        const [left, right] = pair;
        const rows = Math.max(...pair.map((i) => i.partnerships.length));
        const max = Math.max(1, ...pair.flatMap((i) => i.partnerships.map((p) => p.runs)));
        return (
          <View key={left.side.id} style={s.block}>
            <View style={s.teams}>
              {pair.map((inn, i) => {
                const team = teams[inn.side.code];
                return (
                  <View key={inn.side.id} style={[s.team, i === 0 && s.teamLeft]}>
                    <InitialsAvatar label={team.short} tone={team.tone} imageUri={team.avatarUri} size={dp(20)} />
                    <Text style={s.teamName} numberOfLines={1}>{inningsTitle(inn.side, sides, team.name, locale)}</Text>
                  </View>
                );
              })}
            </View>
            {Array.from({ length: rows }, (_, w) => (
              <View key={w} style={s.row}>
                {half(left.partnerships[w], max, palette[0], true)}
                <Text muted style={s.wkt}>{w + 1}</Text>
                {right ? half(right.partnerships[w], max, palette[1], false) : <View style={s.half} />}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  card: { backgroundColor: c.surface, borderRadius: radius.lg, padding: sizes.cardPaddingTight, gap: spacing.md, ...shadows.card },
  title: { ...typography.headlineMd, color: c.text },
  block: { gap: spacing.md },
  teams: { flexDirection: 'row', gap: spacing.md },
  team: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  teamLeft: { flexDirection: 'row-reverse' },
  teamName: { ...typography.labelSm, color: c.text, flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  half: { flex: 1, minWidth: 0, gap: dp(4) },
  halfMirrored: { alignItems: 'flex-end' },
  pair: typography.bodySm,
  right: { textAlign: 'right' },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, width: '100%' },
  barRowMirrored: { flexDirection: 'row-reverse' },
  track: { flex: 1, alignItems: 'flex-start' },
  trackMirrored: { alignItems: 'flex-end' },
  bar: { height: dp(10), borderRadius: radius.pill },
  runs: { ...typography.labelMd, width: dp(28), color: c.text, fontVariant: ['tabular-nums'] },
  wkt: { ...typography.labelSm, width: dp(16), textAlign: 'center', paddingBottom: dp(1) },
});
