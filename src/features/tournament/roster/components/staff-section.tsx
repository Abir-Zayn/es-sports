import { StyleSheet, View } from 'react-native';

import { Button, SettingsGroup, Text } from '@/components/ui';
import { sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { INVITES_ENABLED, MAX_MODERATORS, moderatorCount, type Capabilities } from '../permissions';
import type { Roster, StaffMember } from '../types';
import { PersonRow } from './person-row';

type Props = {
  roster: Roster;
  meId: string;
  caps: Capabilities;
  busy: boolean;
  onInvite: () => void;
  onRemove: (member: StaffMember) => void;
  /** Sends a fresh request to someone who declined. */
  onReinvite?: (member: StaffMember) => void;
};

/** Their role, or where their invite stands. */
function roleOf(member: StaffMember, meId: string): string {
  const role = member.role === 'owner' ? 'Owner' : member.status === 'pending' ? 'Invited' : member.status === 'declined' ? 'Declined' : 'Moderator';
  return member.user.id === meId ? `${role} · You` : role;
}

/** What the viewer may do with one staff row: the owner settles moderators, a moderator may step down. */
function actionOf(member: StaffMember, meId: string, caps: Capabilities): { label: string; a11y: string; reinvite: boolean } | null {
  const name = member.user.name;
  if (member.role === 'owner' || caps.settleInvites === false) return null;
  if (caps.manageStaff) {
    if (member.status === 'declined') return INVITES_ENABLED ? { label: 'Re-invite', a11y: `Re-invite ${name}`, reinvite: true } : null;
    return member.status === 'pending'
      ? { label: 'Cancel', a11y: `Cancel invite for ${name}`, reinvite: false }
      : { label: 'Remove', a11y: `Remove ${name}`, reinvite: false };
  }
  return member.user.id === meId && member.status === 'accepted' ? { label: 'Leave', a11y: 'Step down as moderator', reinvite: false } : null;
}

/** The owner and up to two moderators. Only the owner invites or removes moderators; a moderator may leave. */
export function StaffSection({ roster, meId, caps, busy, onInvite, onRemove, onReinvite }: Props) {
  const styles = useThemedStyles(createStyles);
  const count = moderatorCount(roster);
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>Staff</Text>
        {INVITES_ENABLED ? <Text style={styles.count}>{count} of {MAX_MODERATORS} moderators</Text> : null}
      </View>
      <SettingsGroup>
        {roster.staff.map((member) => {
          const action = actionOf(member, meId, caps);
          const press = action?.reinvite ? onReinvite : onRemove;
          return (
            <View key={member.user.id} style={styles.person}>
              <PersonRow user={member.user} detail={roleOf(member, meId)} trailing={
                action && press ? (
                  <View>
                    <Button
                      label={action.label}
                      variant={action.reinvite ? 'secondary' : 'ghost'}
                      size="compact"
                      disabled={busy || (action.reinvite && count >= MAX_MODERATORS)}
                      accessibilityLabel={action.a11y}
                      onPress={() => press(member)}
                    />
                  </View>
                ) : null
              } />
            </View>
          );
        })}
      </SettingsGroup>
      {caps.manageStaff && INVITES_ENABLED ? (
        <Button label="Invite moderator" variant="secondary" disabled={busy || count >= MAX_MODERATORS} onPress={onInvite} />
      ) : null}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    section: { gap: spacing.md },
    heading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
    title: { ...typography.headlineMd, color: colors.text },
    count: { ...typography.bodyMd, color: colors.textMuted, fontVariant: ['tabular-nums'] },
    person: { paddingHorizontal: sizes.cardPaddingTight },
  });
