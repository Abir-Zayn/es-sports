import Ellipsis from 'lucide-react-native/icons/ellipsis';
import { Pressable, StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { dp, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { RosterTeam } from '../types';

type Props = {
  team: RosterTeam;
  maxSquad: number;
  onOpen: () => void;
  /** Opens what can be done with the team. Absent for someone who may only look. */
  onMore?: () => void;
};

/** One line on where the team stands. A server team's squad is read on its own screen, so only a draft's shows a size. */
function statusOf(team: RosterTeam, maxSquad: number): string {
  if (team.eliminated) return 'Eliminated';
  const name = team.owner?.user.name;
  const owner = !team.owner ? (team.ownedByMe ? 'You own this team' : 'No owner yet')
    : team.owner.status === 'pending' ? `Waiting for ${name}` : team.owner.status === 'declined' ? `${name} declined` : `Owned by ${name}`;
  return team.ownedByMe === undefined ? `${owner} · ${team.players.length}/${maxSquad} players` : owner;
}

/** One team: its picture, name and status. The row opens its squad; everything else is behind the "more" button. */
export function TeamRow({ team, maxSquad, onOpen, onMore }: Props) {
  const { colors } = useTheme();
  const s = useThemedStyles(styles);
  const status = statusOf(team, maxSquad);
  return (
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${team.name}, ${status}`} accessibilityHint="Opens the squad" onPress={onOpen}
        style={({ pressed }) => [s.main, team.eliminated && s.out, pressed && s.pressed]}>
        <InitialsAvatar label={team.short} tone={team.tone} imageUri={team.logoUrl ?? undefined} />
        <View style={s.text}>
          <Text style={s.name} numberOfLines={1}>{team.name}</Text>
          <Text style={s.status} numberOfLines={1}>{status}</Text>
        </View>
      </Pressable>
      {onMore ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`More for ${team.name}`} onPress={onMore} style={({ pressed }) => [s.more, pressed && s.pressed]}>
          <Ellipsis size={dp(20)} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingRight: spacing.sm },
  main: { flex: 1, minWidth: 0, minHeight: dp(72), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingLeft: sizes.cardPaddingTight, paddingVertical: spacing.md },
  text: { flex: 1, minWidth: 0, gap: dp(2) },
  name: { ...typography.bodyMd, color: c.text },
  status: { ...typography.bodySm, color: c.textMuted },
  more: { width: dp(48), height: dp(48), alignItems: 'center', justifyContent: 'center' },
  out: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
});
