import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SettingsGroup, Text } from '@/components/ui';
import { spacing, typography, useThemedStyles, type Palette } from '@/theme';

import type { Capabilities } from '../permissions';
import type { Roster, RosterTeam } from '../types';
import { PopIn } from './pop-in';
import { ARRIVE_DELAY_MS, SlotMeter } from './slot-meter';
import { TeamRow } from './team-row';

type Props = { roster: Roster; caps: Capabilities; onOpen: (team: RosterTeam) => void; onMore: (team: RosterTeam) => void };

/** How many places are filled, then the teams. A team that joins while this shows pops in. */
export function TeamsSection({ roster, caps, onOpen, onMore }: Props) {
  const s = useThemedStyles(styles);
  const [atStart] = useState(() => new Set(roster.teams.map((team) => team.id)));
  const canChange = (team: RosterTeam) => caps.manageTeams || caps.disbandTeams || Boolean(team.ownedByMe);
  return (
    <View style={s.section}>
      <View style={s.heading}>
        <Text accessibilityRole="header" style={s.title}>Teams</Text>
        <Text style={s.count}>{roster.teams.length} of {roster.maxTeams}</Text>
      </View>
      <SlotMeter filled={roster.teams.length} total={roster.maxTeams} />
      <SettingsGroup>
        {roster.teams.length === 0 ? <Text muted style={s.empty}>No teams yet. Add the first one below.</Text>
          : roster.teams.map((team) => (
            <PopIn key={team.id} play={!atStart.has(team.id)} delay={ARRIVE_DELAY_MS}>
              <TeamRow team={team} maxSquad={roster.squadRules.maxSquad} onOpen={() => onOpen(team)} onMore={canChange(team) ? () => onMore(team) : undefined} />
            </PopIn>
          ))}
      </SettingsGroup>
    </View>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  section: { gap: spacing.md },
  heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
  title: { ...typography.headlineMd, color: c.text },
  count: { ...typography.bodyMd, color: c.textMuted, fontVariant: ['tabular-nums'] },
  empty: { paddingVertical: spacing.xl, textAlign: 'center' },
});
