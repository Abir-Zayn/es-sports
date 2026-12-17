import { StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, shadows, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { oversLabel } from '../engine/score-delivery';
import type { ScoreState } from '../types';
import { inningsTitle, type InningsSide } from './innings-sides';

/** One row per innings in the order they were played: overs, wickets and runs. */
export function InningsBreakdown({ sides, teams }: { sides: InningsSide[]; teams: ScoreState['teams'] }) {
  const s = useThemedStyles(styles);
  const { t, locale } = useTranslation();
  return (
    <View style={s.table}>
      <View style={[s.row, s.divider]}>
        <Text style={[s.headCell, s.colRank]}>#</Text>
        <Text style={[s.headCell, s.colTeam]}>{t('scoring.result.teamCol')}</Text>
        <Text style={[s.headCell, s.colStat]}>OV</Text>
        <Text style={[s.headCell, s.colStat]}>W</Text>
        <Text style={[s.headCell, s.colPts]}>RUNS</Text>
      </View>
      {sides.map((side, index) => {
        const team = teams[side.code];
        return (
          <View key={side.id} style={[s.row, s.divider]}>
            <Text style={[s.cellMuted, s.colRank]}>{index + 1}</Text>
            <View style={[s.teamCell, s.colTeam]}>
              <InitialsAvatar label={team.short} tone={team.tone} imageUri={team.avatarUri} size={dp(24)} />
              <Text style={s.teamName} numberOfLines={1}>{inningsTitle(side, sides, team.name, locale)}</Text>
            </View>
            <Text style={[s.cellNum, s.colStat]}>{oversLabel(side.balls)}</Text>
            <Text style={[s.cellNum, s.colStat]}>{side.wickets}</Text>
            <Text style={[s.cellStrong, s.colPts]}>{`${side.runs}${side.declared ? 'd' : ''}`}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  table: { backgroundColor: c.surface, borderRadius: radius.lg, paddingHorizontal: sizes.cardPaddingTight, ...shadows.card },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, gap: spacing.sm },
  divider: { borderBottomWidth: 1, borderBottomColor: c.border },
  headCell: { ...typography.labelSm, color: c.textMuted },
  colRank: { width: dp(22) }, colTeam: { flex: 1, minWidth: 0 }, colStat: { width: dp(44), textAlign: 'right' }, colPts: { width: dp(48), textAlign: 'right' },
  teamCell: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  teamName: { ...typography.labelMd, flexShrink: 1, color: c.text },
  cellMuted: { ...typography.bodyMd, color: c.textMuted, fontVariant: ['tabular-nums'] },
  cellNum: { ...typography.bodyMd, color: c.text, fontVariant: ['tabular-nums'] },
  cellStrong: { ...typography.headlineMd, color: c.text, fontVariant: ['tabular-nums'] },
});
