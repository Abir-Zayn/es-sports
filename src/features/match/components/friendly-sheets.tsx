import Check from 'lucide-react-native/icons/check';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SegmentedControl, Text } from '@/components/ui';
import { playerRoles, Sheet, UserSearchSheet, type PlayerRole, type UserSummary } from '@/features/tournament/roster';
import { AddGuestSheet } from '@/features/tournament/squad';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { searchPlayers, suggestPlayers } from '@/features/profile/server/search-players';
import { SQUAD_MAX } from '../utils/friendly-rules';
import { roleLabel } from '../utils/match-details';
import type { FriendlyMatchSetup, FriendlySide } from '../types';

export type FriendlySheet = { kind: 'find' | 'guest'; side: FriendlySide } | { kind: 'scorer' } | null;

type Props = {
  sheet: FriendlySheet;
  /** Why the last add was refused, shown inside the open sheet. */
  error: string | null;
  meId: string;
  setup: FriendlyMatchSetup;
  onClose: () => void;
  onAddMembers: (side: FriendlySide, members: { user: UserSummary; role: PlayerRole }[]) => void;
  onAddGuest: (side: FriendlySide, input: { name: string; phone: string; role: PlayerRole }) => void;
  onPickScorer: (userId: string) => void;
};

/**
 * The sheets of friendly setup: find app users and add several at once, quick add a guest, or choose the scorer. The find sheet opens with
 * suggested players, so names show without searching. People already on this side are left out, and players taken by
 * the other side show as booked, since one person plays for one side.
 */
export function FriendlySheets({ sheet, error, meId, setup, onClose, onAddMembers, onAddGuest, onPickScorer }: Props) {
  const { t, locale } = useTranslation();
  const [role, setRole] = useState<PlayerRole>('Batter');
  // Each person keeps the role that was chosen when they were selected.
  const [roles, setRoles] = useState<Record<string, PlayerRole>>({});
  const side = sheet && sheet.kind !== 'scorer' ? sheet.side : 'teamA';
  const other = side === 'teamA' ? 'teamB' : 'teamA';
  const nameOf = (s: FriendlySide) => setup[s].name.trim() || (s === 'teamA' ? t('friendly.teamA') : t('friendly.teamB'));
  const sideName = nameOf(side);
  const own = setup[side].players.flatMap((p) => (p.userId ? [p.userId] : []));
  const booked = Object.fromEntries(setup[other].players.flatMap((p) => (p.userId ? [[p.userId, nameOf(other)]] : [])));
  const room = SQUAD_MAX - setup[side].players.length;
  const roleOptions = playerRoles.map((id) => ({
    id,
    label: id === 'All-rounder' ? t('friendly.sheets.allRound') : roleLabel(id, locale),
  }));
  return <>
    <UserSearchSheet visible={sheet?.kind === 'find'} title={t('friendly.sheets.addToTitle', { team: sideName })}
      hint={t(setup.matchType === 'test' ? 'testMatch.findHint' : 'friendly.sheets.findHint')}
      search={searchPlayers} suggest={suggestPlayers} excludeIds={own} bookedBy={booked} inviting={false} actionLabel={t('friendly.sheets.addLabel')} onClose={onClose}
      error={error ?? (room <= 0 ? t('friendly.rules.squadFull', { max: SQUAD_MAX }) : null)} maxSelect={Math.max(0, room)}
      onPick={(user) => setRoles((current) => ({ ...current, [user.id]: role }))}
      pickedDetail={Object.fromEntries(Object.entries(roles).map(([id, picked]) => [id, roleLabel(picked, locale)]))}
      onInviteMany={(users) => onAddMembers(side, users.map((user) => ({ user, role: roles[user.id] ?? role })))}>
      <SegmentedControl options={roleOptions} selected={role} onSelect={setRole} accessibilityLabel={t('friendly.sheets.playingRoleA11y')} />
    </UserSearchSheet>
    <AddGuestSheet visible={sheet?.kind === 'guest'} locked={false} adding={false} error={error} onClose={onClose}
      note={t('playerInvites.quickAddMatchNote', { team: sideName })}
      onAdd={(input) => onAddGuest(side, input)} />
    <Sheet visible={sheet?.kind === 'scorer'} title={t('friendly.sheets.chooseScorer')} onClose={onClose}>
      <ScorerOptions meId={meId} setup={setup} onPick={onPickScorer} />
    </Sheet>
  </>;
}

function ScorerOptions({ meId, setup, onPick }: { meId: string; setup: FriendlyMatchSetup; onPick: (id: string) => void }) {
  const s = useThemedStyles(styles);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const current = setup.assignedScorerId || meId;
  const members = [...setup.teamA.players, ...setup.teamB.players].filter((p) => p.userId && p.userId !== meId);
  const options = [{ id: meId, name: t('friendly.you'), detail: t('friendly.sheets.youDetail') },
    ...members.map((p) => ({ id: p.userId ?? '', name: p.name, detail: t('friendly.sheets.memberDetail') }))];
  return <View style={s.list}>
    {options.map((o) => <Pressable key={o.id} accessibilityRole="radio" accessibilityState={{ checked: o.id === current }}
      accessibilityLabel={t('friendly.sheets.scorerOptionA11y', { name: o.name })} onPress={() => onPick(o.id)} style={[s.option, o.id === current && s.on]}>
      <View style={s.text}><Text style={s.name}>{o.name}</Text><Text muted style={s.detail}>{o.detail}</Text></View>
      {o.id === current ? <Check size={sizes.icon} color={colors.link} /> : null}
    </Pressable>)}
    {members.length === 0 ? <Text muted style={s.detail}>{t('friendly.sheets.noMembers')}</Text> : null}
  </View>;
}

const styles = (c: Palette) => StyleSheet.create({
  list: { gap: spacing.sm, paddingBottom: spacing.md },
  option: {
    minHeight: dp(56), flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg,
    borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: c.surfaceRaised,
  },
  on: { borderColor: c.primary, backgroundColor: c.primarySoft },
  text: { flex: 1, gap: dp(2) },
  name: typography.headlineMd,
  detail: typography.bodySm,
});
