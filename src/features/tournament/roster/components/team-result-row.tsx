import Check from 'lucide-react-native/icons/check';
import Clock from 'lucide-react-native/icons/clock';
import Plus from 'lucide-react-native/icons/plus';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppBadge, InitialsAvatar, Text } from '@/components/ui';
import type { DirectoryTeam } from '@/features/team/data/team-lifecycle';
import { dp, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { PopIn, Ripple } from './pop-in';

export type AddOutcome = 'added' | 'requested';
type Props = {
  team: DirectoryTeam;
  /** Why the team cannot join. Only a screen reader hears it; the row shows a Busy (or Draft) badge. */
  busyReason?: string;
  /** Set once the team was added, or its owner asked, in this search. */
  outcome?: AddOutcome;
  adding: boolean;
  disabled: boolean;
  onAdd: () => void;
};

/** One team found in the search, with a round + that turns into a check once the team is in. */
export function TeamResultRow({ team, busyReason, outcome, adding, disabled, onAdd }: Props) {
  const { colors } = useTheme();
  const s = useThemedStyles(styles);
  const players = `${team.members} ${team.members === 1 ? 'player' : 'players'}`;
  return (
    <View style={s.row}>
      <InitialsAvatar label={team.shortName} tone={team.tone} imageUri={team.logoUrl} />
      <View style={s.text} accessible accessibilityLabel={[team.name, busyReason ? `cannot join, ${busyReason}` : null, team.area, players].filter(Boolean).join(', ')}>
        <View style={s.title}>
          <Text style={s.name} numberOfLines={1}>{team.name}</Text>
          {busyReason ? <AppBadge label={team.registeredAt === null ? 'Draft' : 'Busy'} color={colors.textMuted} /> : null}
        </View>
        <Text style={s.detail} numberOfLines={1}>
          {outcome === 'added' ? 'Added' : outcome === 'requested' ? 'Requested' : [players, team.area].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {busyReason ? null : outcome ? <Done name={team.name} outcome={outcome} /> : (
        <Pressable accessibilityRole="button" accessibilityLabel={`Add ${team.name}`} accessibilityState={{ disabled: disabled || adding, busy: adding }}
          disabled={disabled || adding} hitSlop={spacing.xs} onPress={onAdd} style={({ pressed }) => [s.button, s.add, disabled && !adding && s.off, pressed && s.pressed]}>
          {adding ? <ActivityIndicator color={colors.link} /> : <Plus size={dp(20)} color={colors.text} />}
        </Pressable>
      )}
    </View>
  );
}

function Done({ name, outcome }: { name: string; outcome: AddOutcome }) {
  const { colors } = useTheme();
  const s = useThemedStyles(styles);
  const added = outcome === 'added';
  return (
    <View style={s.button} accessible accessibilityLabel={added ? `${name} added` : `Request sent to ${name}`}>
      {added ? <Ripple color={colors.success} size={BUTTON} /> : null}
      <PopIn play style={[s.button, { backgroundColor: added ? colors.success : colors.surfaceRaised }]}>
        {added ? <Check size={dp(22)} color={colors.surface} strokeWidth={3} /> : <Clock size={dp(20)} color={colors.textMuted} />}
      </PopIn>
    </View>
  );
}

const BUTTON = dp(44);
const styles = (c: Palette) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: c.border },
  text: { flex: 1, minWidth: 0, gap: dp(2) },
  title: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { ...typography.bodyMd, color: c.text, flexShrink: 1 },
  detail: { ...typography.bodySm, color: c.textMuted },
  button: { width: BUTTON, height: BUTTON, borderRadius: BUTTON / 2, alignItems: 'center', justifyContent: 'center' },
  add: { backgroundColor: c.surfaceRaised },
  off: { opacity: 0.45 },
  pressed: { transform: [{ scale: 0.95 }] },
});
