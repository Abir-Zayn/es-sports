import { format, parseISO } from 'date-fns';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronUp from 'lucide-react-native/icons/chevron-up';
import { StyleSheet, View } from 'react-native';

import { FixtureTile } from '@/components/match/fixture-tile';
import { AppIconTile, Text } from '@/components/ui';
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
  /** Shows or hides the day's matches; given, the heading reads "Tuesday, 9 Dec (5)" with a toggle on the right. */
  onToggle?: () => void;
  /** Whether the matches show. Defaults to true. */
  open?: boolean;
};

/** One playing day: its date and match count, then each match as the shared match tile. Collapsible when `onToggle` is given. */
export function ScheduleDay({ date, matches, venue, onEdit, groupOf, onToggle, open = true }: Props) {
  const styles = useThemedStyles(createStyles);
  const day = format(parseISO(date), 'EEEE, d MMM');
  const count = matches.length === 1 ? '1 match' : `${matches.length} matches`;
  return (
    <View style={styles.day}>
      {onToggle ? (
        <View style={[styles.heading, styles.toggleHeading]}>
          <Text accessibilityRole="header" accessibilityLabel={`${day}, ${count}`} style={[styles.date, styles.grow]}>
            {day} <Text style={styles.inlineCount}>{`(${matches.length})`}</Text>
          </Text>
          <AppIconTile icon={open ? ChevronUp : ChevronDown} onPress={onToggle}
            accessibilityLabel={`${open ? 'Hide' : 'Show'} matches on ${day}`} />
        </View>
      ) : (
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.date}>{day}</Text>
          <Text style={styles.count}>{count}</Text>
        </View>
      )}
      {open ? <View style={styles.list}>
        {matches.map((match) => (
          <FixtureTile key={match.id} fixture={toFixture(match, venue, groupOf?.(match))} showBadge={Boolean(match.cancelled) || isForfeited(match)}
            badgeLabel={match.cancelled ? 'Cancelled' : isForfeited(match) ? 'Forfeited' : undefined}
            onPress={onEdit ? () => onEdit(match) : undefined} />
        ))}
      </View> : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    day: { gap: spacing.sm },
    heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
    date: typography.headlineMd,
    toggleHeading: { alignItems: 'center', gap: spacing.md },
    grow: { flex: 1, minWidth: 0 },
    inlineCount: { color: colors.textMuted, fontVariant: ['tabular-nums'] },
    count: { ...typography.labelSm, color: colors.textMuted, fontVariant: ['tabular-nums'] },
    list: { gap: spacing.md },
  });
