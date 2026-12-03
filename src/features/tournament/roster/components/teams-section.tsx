import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { INVITES_ENABLED, type Capabilities } from '../permissions';
import type { Roster, RosterTeam } from '../types';
import { TeamRow } from './team-row';

type Props = {
  roster: Roster;
  caps: Capabilities;
  busy: boolean;
  onCreate: () => void;
  onInviteOwner: (team: RosterTeam) => void;
  onReinviteOwner: (team: RosterTeam) => void;
  onCancelInvite: (team: RosterTeam) => void;
  onShareInvite: (team: RosterTeam) => void;
  onViewSquad: (team: RosterTeam) => void;
  onEditPhotos: (team: RosterTeam) => void;
  onDisband: (team: RosterTeam) => void;
  onToggleEliminated: (team: RosterTeam) => void;
  /** Enters a team the viewer already owns or administers. Only published tournaments offer it. */
  onAddOwn?: () => void;
  /** Finds any registered team to add, or to ask its owner. Only published tournaments offer it. */
  onSearch?: () => void;
};

/** The tournament's teams, up to its team count, with hairlines between them and a button to add one. */
export function TeamsSection({ roster, caps, busy, onCreate, onInviteOwner, onReinviteOwner, onCancelInvite, onShareInvite, onViewSquad, onEditPhotos, onDisband, onToggleEliminated, onAddOwn, onSearch }: Props) {
  const styles = useThemedStyles(createStyles);
  const full = roster.teams.length >= roster.maxTeams;
  return (
    <Card style={styles.section}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>
          Teams
        </Text>
        <Text style={styles.count}>
          {roster.teams.length}/{roster.maxTeams} added
        </Text>
      </View>
      <Text variant="caption" muted>
        {INVITES_ENABLED
          ? 'Each team gets one owner. Once they accept, they invite the players and pick one team moderator.'
          : 'Open a team\'s squad to add players to it directly.'}
      </Text>
      {roster.teams.length === 0 ? (
        <Text muted style={styles.empty}>
          No teams yet.
        </Text>
      ) : (
        <View>
          {roster.teams.map((team, i) => (
            <View key={team.id} style={i > 0 ? styles.divided : undefined}>
              <TeamRow
                team={team}
                maxSquad={roster.squadRules.maxSquad}
                caps={caps}
                busy={busy}
                onInviteOwner={() => onInviteOwner(team)}
                onReinviteOwner={() => onReinviteOwner(team)}
                onCancelInvite={() => onCancelInvite(team)}
                onShareInvite={() => onShareInvite(team)}
                onViewSquad={() => onViewSquad(team)}
                onEditPhotos={() => onEditPhotos(team)}
                onDisband={() => onDisband(team)}
                onToggleEliminated={() => onToggleEliminated(team)}
              />
            </View>
          ))}
        </View>
      )}
      {caps.manageTeams ? (
        <Button label={full ? 'All teams added' : 'Create team'} disabled={busy || full} onPress={onCreate} />
      ) : null}
      {caps.manageTeams && onAddOwn && !full ? <Button label="Add my team" variant="secondary" disabled={busy} onPress={onAddOwn} /> : null}
      {caps.manageTeams && onSearch && !full ? <Button label="Search teams" variant="secondary" disabled={busy} onPress={onSearch} /> : null}
    </Card>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    section: { gap: spacing.sm },
    heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
    title: typography.headlineMd,
    count: { ...typography.labelSm, color: colors.textMuted, fontVariant: ['tabular-nums'] },
    empty: { paddingVertical: spacing.md },
    divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  });
