import { format, parseISO } from 'date-fns';
import { StyleSheet, View } from 'react-native';

import { FixtureTile } from '@/components/match/fixture-tile';
import { Text } from '@/components/ui';
import { spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { isForfeited } from '../match-state';
import { toFixture } from '../to-fixture';
import type { ScheduledMatch } from '../types';

type Props = {
  date: string;
  matches: ScheduledMatch[];
  venue: string;
  /** Opens a match to move it. Omit for a read-only schedule. */
  onEdit?: (match: ScheduledMatch) => void;
  /** Names the group a league match belongs to, shown in its title. */
  groupOf?: (match: ScheduledMatch) => string | undefined;
};

/** One playing day: its date and match count, then each match as the shared match tile. */
export function ScheduleDay({ date, matches, venue, onEdit, groupOf }: Props) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.day}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.date}>
          {format(parseISO(date), 'EEEE, d MMM')}
        </Text>
        <Text style={styles.count}>{matches.length === 1 ? '1 match' : `${matches.length} matches`}</Text>
      </View>
      <View style={styles.list}>
        {matches.map((match) => (
          <FixtureTile key={match.id} fixture={toFixture(match, venue, groupOf?.(match))} showBadge={Boolean(match.cancelled) || isForfeited(match)}
            badgeLabel={match.cancelled ? 'Cancelled' : isForfeited(match) ? 'Forfeited' : undefined}
            onPress={onEdit ? () => onEdit(match) : undefined} />
        ))}
      </View>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    day: { gap: spacing.sm },
    heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    date: typography.headlineMd,
    count: { ...typography.labelSm, color: colors.textMuted, fontVariant: ['tabular-nums'] },
    list: { gap: spacing.md },
  });
