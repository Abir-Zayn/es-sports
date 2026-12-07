import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { SegmentedControl, Text } from '@/components/ui';
import { sizes, spacing } from '@/theme';

import { ChoiceChips } from './choice-chips';
import { ScheduleDay } from './schedule-day';
import type { ScheduledMatch } from '../types';

type Props = {
  matches: ScheduledMatch[];
  venue: string;
  /** Team ids per drawn group; null or empty when there are no groups. */
  groupIds: string[][] | null;
  bottomInset: number;
};

type Mode = 'day' | 'group';
const views: { id: Mode; label: string }[] = [{ id: 'day', label: 'By day' }, { id: 'group', label: 'By group' }];
const groupName = (index: number) => `Group ${String.fromCharCode(65 + index)}`;

/** The whole schedule on its own page: day by day, or filtered to one group. */
export function ScheduleOverview({ matches, venue, groupIds, bottomInset }: Props) {
  const [view, setView] = useState<Mode>('day');
  const [group, setGroup] = useState(0);
  const groups = groupIds ?? [];
  const groupIndexOf = (m: ScheduledMatch) =>
    m.stage === 'League' && m.home.kind === 'team' ? groups.findIndex((ids) => ids.includes((m.home as { team: { id: string } }).team.id)) : -1;
  const groupOf = (m: ScheduledMatch) => (groupIndexOf(m) >= 0 ? groupName(groupIndexOf(m)) : undefined);
  const shown = view === 'group' ? matches.filter((m) => groupIndexOf(m) === group) : matches;
  const days = [...new Set(shown.map((m) => m.date))];

  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomInset + spacing.xxl }]}>
        {groups.length > 0 ? <SegmentedControl options={views} selected={view} onSelect={setView} accessibilityLabel="Group the schedule by" /> : null}
        {view === 'group' && groups.length > 0 ? (
          <ChoiceChips label="Group" scroll value={group} onChange={setGroup}
            choices={groups.map((_, i) => ({ value: i, label: groupName(i), spoken: groupName(i) }))} />
        ) : null}
        {days.length === 0 ? <Text muted>No matches to show.</Text> : days.map((date) => (
          <ScheduleDay key={date} date={date} venue={venue} matches={shown.filter((m) => m.date === date)} groupOf={groupOf} />
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: sizes.gutter, gap: sizes.sectionGap },
});
