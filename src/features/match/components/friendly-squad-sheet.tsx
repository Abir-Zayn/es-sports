import Check from 'lucide-react-native/icons/check';
import Share2 from 'lucide-react-native/icons/share-2';
import X from 'lucide-react-native/icons/x';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppIconTile, InitialsAvatar, Text } from '@/components/ui';
import { Sheet } from '@/features/tournament/roster';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { roleLabel } from '../utils/match-details';
import type { FriendlyPlayer, FriendlyTeamSquad } from '../types';

type Props = {
  visible: boolean;
  title: string;
  squad: FriendlyTeamSquad;
  /** Why the last lineup change was refused. */
  error?: string;
  onClose: () => void;
  onTogglePlaying: (player: FriendlyPlayer) => void;
  onRemove: (player: FriendlyPlayer) => void;
  /** Opens the Invite Ready Bottom Sheet for a guest player. */
  onInviteGuest?: (player: FriendlyPlayer) => void;
  invitingId?: string | null;
};

/** One side's squad in a sheet, so the card stays short: who is in it, who plays, and removing someone. */
export function FriendlySquadSheet({ visible, title, squad, error, onClose, onTogglePlaying, onRemove, onInviteGuest, invitingId }: Props) {
  const s = useThemedStyles(styles);
  const { colors } = useTheme();
  const { t, locale } = useTranslation();
  return <Sheet visible={visible} title={title} onClose={onClose}>
    {squad.players.length > 0 ? <Text muted style={s.detail}>{t('friendly.squad.lineupPrompt')}</Text> : null}
    {error ? <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text> : null}
    {squad.players.length === 0 ? <View style={s.empty}>
      <Text muted style={s.emptyText}>{t('friendly.squad.empty')}</Text>
    </View> : <ScrollView style={s.list} contentContainerStyle={s.listContent}>
      {squad.players.map((p, index) => <View key={p.id} style={[s.player, index > 0 ? s.divided : null]}>
        <InitialsAvatar label={initialsOf(p.name)} imageUri={p.avatarUrl} size={sizes.avatar} />
        <View style={[s.who, !p.playing ? s.bench : null]}>
          <Text style={s.name} numberOfLines={1}>{p.name}</Text>
          <Text muted style={s.detail}>{roleLabel(p.role, locale)} · {p.userId ? t('friendly.squad.appUser') : t('friendly.squad.guest')}</Text>
        </View>
        {!p.userId && onInviteGuest ? (
          <AppIconTile
            icon={Share2}
            size={dp(36)}
            iconSize={sizes.iconSmall}
            borderRadius={radius.pill}
            accessibilityLabel={t('playerInvites.shareGuestA11y', { name: p.name })}
            onPress={invitingId === p.id ? undefined : () => onInviteGuest(p)}
          />
        ) : null}
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: p.playing }} accessibilityLabel={t('friendly.squad.playingA11y', { name: p.name })}
          onPress={() => onTogglePlaying(p)} style={s.selection}>
          <View style={[s.box, p.playing && s.boxOn]}>{p.playing ? <Check size={dp(14)} color={colors.primaryText} strokeWidth={3} /> : null}</View>
        </Pressable>
        <AppIconTile icon={X} size={dp(36)} iconSize={sizes.iconSmall} borderRadius={radius.pill} accessibilityLabel={t('friendly.squad.removeA11y', { name: p.name })} onPress={() => onRemove(p)} />
      </View>)}
    </ScrollView>}
  </Sheet>;
}

const styles = (c: Palette) => StyleSheet.create({
  detail: typography.bodySm,
  error: { ...typography.bodySm, color: c.danger },
  empty: { alignItems: 'center', padding: spacing.lg, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: c.outline },
  emptyText: { ...typography.bodyMd, textAlign: 'center' },
  list: { flexGrow: 0, borderRadius: radius.md, backgroundColor: c.surfaceRaised },
  listContent: { paddingHorizontal: spacing.lg },
  player: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
  bench: { opacity: 0.75 },
  who: { flex: 1, minWidth: 0, gap: dp(1) },
  name: typography.headlineMd,
  selection: { width: dp(44), height: dp(44), alignItems: 'center', justifyContent: 'center' },
  box: { width: sizes.icon, height: sizes.icon, borderRadius: radius.pill, borderWidth: 1.5, borderColor: c.outline, alignItems: 'center', justifyContent: 'center' },
  boxOn: { borderColor: c.primary, backgroundColor: c.primary },
});
