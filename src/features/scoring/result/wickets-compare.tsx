import { StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, shadows, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import type { ScoreState } from '../types';
import { inningsTitle } from './innings-sides';
import { inningsPairs, type SummaryInnings } from './summary-data';

/** Fall of wickets with one column per side, so the same wicket of each side reads across one row. */
export function WicketsCompare({ innings, teams }: { innings: SummaryInnings[]; teams: ScoreState['teams'] }) {
  const s = useThemedStyles(styles);
  const { t, locale } = useTranslation();
  const sides = innings.map((i) => i.side);
  if (innings.every((i) => i.fall.length === 0)) return null;
  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.title}>{t('match.scorecard.fallOfWickets')}</Text>
      {inningsPairs(innings).map((pair) => {
        const rows = Math.max(...pair.map((i) => i.fall.length));
        return (
          <View key={pair[0].side.id}>
            <View style={[s.row, s.head]}>
              <Text style={[s.headCell, s.wkt]}>#</Text>
              {pair.map((inn) => {
                const team = teams[inn.side.code];
                return (
                  <View key={inn.side.id} style={[s.col, s.teamHead]}>
                    <InitialsAvatar label={team.short} tone={team.tone} imageUri={team.avatarUri} size={dp(20)} />
                    <Text style={s.teamName} numberOfLines={1}>{inningsTitle(inn.side, sides, team.name, locale)}</Text>
                  </View>
                );
              })}
            </View>
            {Array.from({ length: rows }, (_, w) => (
              <View key={w} style={[s.row, w < rows - 1 && s.divider]}>
                <Text muted style={[s.cellNum, s.wkt]}>{w + 1}</Text>
                {pair.map((inn) => {
                  const fall = inn.fall[w];
                  return fall ? (
                    <View key={inn.side.id} style={s.col} accessible
                      accessibilityLabel={t('match.scorecard.wicketFallA11y', { name: fall.name, score: fall.score, over: fall.over })}>
                      <Text style={s.score}>{fall.score.split('-')[1]}<Text muted style={s.over}>{`  ${t('match.ovShort', { overs: fall.over })}`}</Text></Text>
                      <Text muted style={s.name} numberOfLines={1}>{fall.name}</Text>
                    </View>
                  ) : <Text key={inn.side.id} muted style={[s.col, s.cellNum]}>–</Text>;
                })}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
  head: { borderBottomWidth: 1, borderBottomColor: c.border },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
  headCell: { ...typography.labelSm, color: c.textMuted },
  wkt: { width: dp(18) },
  col: { flex: 1, minWidth: 0, gap: dp(2) },
  teamHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  teamName: { ...typography.labelSm, color: c.text, flexShrink: 1 },
  score: { ...typography.labelMd, color: c.text, fontVariant: ['tabular-nums'] },
  over: { ...typography.bodySm, fontVariant: ['tabular-nums'] },
  name: typography.bodySm,
  cellNum: { ...typography.bodyMd, fontVariant: ['tabular-nums'] },
});
