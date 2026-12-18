import { StyleSheet, View } from 'react-native';

import { TeamScoreRow } from '@/components/match/team-score-row';
import { Text } from '@/components/ui';
import type { TopPlayer } from '@/features/scoring/result/top-players';
import { useTranslation } from '@/i18n';
import { radius, shadows, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';
import type { TeamInfo } from '@/types/cricket';

import { TopPlayersCard } from './top-players-card';

export type ResultTeamLine = { team: TeamInfo; score: string; overs: string; won: boolean };

type Props = {
  headline: string; teams: ResultTeamLine[]; topPlayers: TopPlayer[];
  /** A Test adds up innings, so its overs are left out of the row. */
  stacked?: boolean;
};

/** The finished match in one card: the result first, then each side's score, then the player of the match. */
export function MatchResultSummaryCard({ headline, teams, topPlayers, stacked = false }: Props) {
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  const decided = teams.some((line) => line.won);

  return (
    <View style={s.card}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={s.headline}>{headline}</Text>
      <View style={s.teams}>
        {teams.map((line) => (
          <View key={line.team.short + line.team.name} accessible
            accessibilityLabel={stacked ? `${line.team.name}, ${line.score}` : `${line.team.name}, ${line.score}, ${t('match.hero.oversA11y', { count: line.overs })}`}>
            <TeamScoreRow team={{ ...line.team, score: line.score, overs: stacked ? '' : t('match.ovShort', { overs: line.overs }), batting: line.won || !decided }} />
          </View>
        ))}
      </View>
      <TopPlayersCard players={topPlayers} />
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    card: { backgroundColor: c.surface, borderRadius: radius.lg, padding: sizes.cardPaddingTight, gap: spacing.lg, ...shadows.card },
    headline: { ...typography.headlineLg, color: c.text },
    teams: { gap: spacing.md },
  });
