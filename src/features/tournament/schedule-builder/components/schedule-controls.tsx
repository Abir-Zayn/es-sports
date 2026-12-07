import { StyleSheet, View } from 'react-native';

import { Button, SegmentedControl, Text } from '@/components/ui';
import { spacing } from '@/theme';

import type { ScheduleMode, SlotSettings } from '../types';
import { ScheduleSettings } from './schedule-settings';

type Props = {
  mode: ScheduleMode;
  settings: SlotSettings;
  hasMatches: boolean;
  /** Matches have started, so the schedule can only change one match at a time. */
  locked: boolean;
  /** Groups are drawn: matches are spread over the tournament days, so there is no matches-per-day choice. */
  byGroups?: boolean;
  /** Days the group matches take: null until the owner picks, then 1 to `maxGroupDays`. Groups only. */
  groupDays?: number | null;
  maxGroupDays?: number;
  onGroupDays?: (days: number) => void;
  onMode: (mode: ScheduleMode) => void;
  onSettings: (next: Partial<SlotSettings>) => void;
  onDraw: () => void;
  onAdd: () => void;
};

const modes: { id: ScheduleMode; label: string }[] = [
  { id: 'auto', label: 'Auto draw' },
  { id: 'manual', label: 'Manual' },
];

/** The owner's choice of an auto-drawn or hand-made schedule, with the controls for each. */
export function ScheduleControls({ mode, settings, hasMatches, locked, byGroups, groupDays, maxGroupDays = 1, onGroupDays, onMode, onSettings, onDraw, onAdd }: Props) {
  if (locked) {
    return <Text variant="caption" muted>Matches have started. Tap a match to move or cancel it.</Text>;
  }
  return (
    <View style={styles.wrap}>
      <SegmentedControl options={modes} selected={mode} onSelect={onMode} accessibilityLabel="How to make the schedule" />
      {mode === 'auto' ? (
        <>
          <ScheduleSettings settings={settings} onChange={onSettings} hidePerDay={byGroups}
            groupDays={byGroups ? { value: groupDays ?? null, max: maxGroupDays, onChange: (d) => onGroupDays?.(d) } : undefined} />
          <Button label={hasMatches ? 'Redraw schedule' : 'Draw schedule'} variant={hasMatches ? 'secondary' : 'primary'} disabled={byGroups && !groupDays} onPress={onDraw} />
        </>
      ) : (
        <>
          <Button label="Add match" variant={hasMatches ? 'secondary' : 'primary'} onPress={onAdd} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { gap: spacing.md } });
