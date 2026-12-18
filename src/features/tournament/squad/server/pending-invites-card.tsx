import Share2 from 'lucide-react-native/icons/share-2';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { formatInviteCode, type PendingTeamInvite } from '@/features/invitations';
import { useTranslation } from '@/i18n';
import { sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

type Props = {
  invites: PendingTeamInvite[];
  revokingId: string | null;
  onShare: (invite: PendingTeamInvite) => void;
  onRevoke: (invite: PendingTeamInvite) => void;
};

/** Pending one-time invite codes waiting for guests to join this squad. */
export function PendingInvitesCard({ invites, revokingId, onShare, onRevoke }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = useThemedStyles(styles);
  if (invites.length === 0) return null;
  return (
    <View style={s.section}>
      <Text accessibilityRole="header" muted style={s.heading}>
        {t('playerInvites.pendingSection')}
      </Text>
      <Card padding="none" style={s.card}>
        {invites.map((invite, index) => (
          <View key={invite.id} style={[s.row, index > 0 ? s.divided : null]}>
            <View style={s.info}>
              <Text style={s.name} numberOfLines={1}>{invite.guestName}</Text>
              <Text muted style={s.detail} numberOfLines={1}>
                {t('playerInvites.pendingDetail', { role: invite.guestRole, code: formatInviteCode(invite.code) })}
              </Text>
            </View>
            <View style={s.actions}>
              <Button
                label={t('playerInvites.shareAction')}
                variant="secondary"
                size="compact"
                leading={<Share2 size={sizes.iconSmall} color={colors.text} />}
                accessibilityLabel={t('playerInvites.shareGuestA11y', { name: invite.guestName })}
                onPress={() => onShare(invite)}
              />
              <Button
                label={t('playerInvites.revokeAction')}
                variant="ghost"
                size="compact"
                disabled={revokingId === invite.id}
                accessibilityLabel={t('playerInvites.revokeGuestA11y', { name: invite.guestName })}
                onPress={() => onRevoke(invite)}
              />
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    section: { gap: spacing.sm },
    heading: typography.labelUppercase,
    card: { paddingHorizontal: sizes.cardPaddingTight },
    row: { paddingVertical: spacing.md, gap: spacing.sm },
    divided: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
    info: { gap: 2 },
    name: typography.headlineMd,
    detail: typography.bodySm,
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  });
