import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Trophy from 'lucide-react-native/icons/trophy';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card, InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { HallTeam } from '../types';

type Props = { title: string; teams: HallTeam[]; /** The period is still on, so the first team only leads. */ running: boolean; onOpen: (team: HallTeam) => void };

/** The team award: the winner, then the runner-up a size smaller. */
export function TeamAward({ title, teams, running, onOpen }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  if (teams.length === 0) return null;
  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      <Card padding="none" style={styles.card}>
        {teams.map((team, i) => {
          const first = i === 0;
          const standing = first ? (running ? t('hallOfFame.leading') : null) : t('hallOfFame.runnerUp');
          const record = [standing, t('hallOfFame.teamRecord', { wins: team.wins, matches: team.matches }), `${team.runs} ${t('hallOfFame.runs')}`]
            .filter(Boolean).join(' · ');
          return (
            <Pressable key={team.id} accessibilityRole="button" accessibilityLabel={`${team.name}, ${record}`} accessibilityHint={t('hallOfFame.openHint')}
              onPress={() => onOpen(team)} style={({ pressed }) => [styles.row, !first && styles.divider, pressed && styles.pressed]}>
              <InitialsAvatar label={initialsOf(team.name)} imageUri={team.logoUrl} size={dp(first ? 64 : 44)} />
              <View style={styles.names}>
                <Text style={first ? styles.winner : styles.name} numberOfLines={2}>{team.name}</Text>
                <Text muted style={styles.small}>{record}</Text>
              </View>
              {first ? <Trophy size={sizes.icon} color={colors.accent} /> : <ChevronRight size={sizes.iconSmall} color={colors.textMuted} />}
            </Pressable>
          );
        })}
      </Card>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    section: { gap: spacing.md },
    title: typography.headlineLg,
    card: { paddingHorizontal: sizes.cardPaddingTight, paddingVertical: spacing.xs },
    row: { minHeight: dp(64), flexDirection: 'row', alignItems: 'center', gap: spacing.lg, paddingVertical: spacing.md },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    pressed: { opacity: 0.6 },
    names: { flex: 1, minWidth: 0, gap: dp(2) },
    winner: typography.headlineLg,
    name: typography.bodyMd,
    small: { ...typography.bodySm, fontVariant: ['tabular-nums'] },
  });
