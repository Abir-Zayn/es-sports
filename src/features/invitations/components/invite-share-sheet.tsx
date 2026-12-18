import * as Clipboard from 'expo-clipboard';
import Check from 'lucide-react-native/icons/check';
import Copy from 'lucide-react-native/icons/copy';
import Link2 from 'lucide-react-native/icons/link-2';
import Mail from 'lucide-react-native/icons/mail';
import MessageCircle from 'lucide-react-native/icons/message-circle';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import Send from 'lucide-react-native/icons/send';
import Share2 from 'lucide-react-native/icons/share-2';
import { useState, type ComponentType } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { Sheet } from '@/features/tournament/roster';
import { useTranslation } from '@/i18n';
import { openChannelShare, shareText, type DirectShareChannel } from '@/lib/share';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { buildPlayerInviteMessage } from '../utils/pending-invite';

export type InviteSharePayload = {
  code: string;
  inviterName: string;
  guestName: string;
  teamName: string;
  contextName: string;
};

type Props = { invite: InviteSharePayload | null; onClose: () => void };
type ChannelItem = { key: DirectShareChannel | 'more'; label: string; icon: ComponentType<{ size?: number; color?: string }>; onPress: () => void };

/**
 * Invite Ready Bottom Sheet shown right after Quick Add Player (or when tapping Share on a pending guest).
 * Offers native OS Share Sheet (WhatsApp, Messenger, Instagram, Discord, Telegram, Email, SMS), direct channel
 * shortcuts, and one-tap Copy Code / Copy Link.
 */
export function InviteShareSheet({ invite, onClose }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = useThemedStyles(styles);
  const [copied, setCopied] = useState<{ code: string; kind: 'code' | 'link' } | null>(null);

  const title = invite?.guestName
    ? t('playerInvites.sheetTitle', { name: invite.guestName })
    : t('playerInvites.sheetTitleFallback');

  const payload = invite
    ? buildPlayerInviteMessage({ inviterName: invite.inviterName, teamName: invite.teamName, contextName: invite.contextName, code: invite.code })
    : null;

  const copiedKind = invite && copied?.code === invite.code ? copied.kind : null;

  async function copyValue(kind: 'code' | 'link', value: string) {
    if (!invite) return;
    try {
      await Clipboard.setStringAsync(value);
      setCopied({ code: invite.code, kind });
    } catch {
      // Ignore clipboard failures on restricted environments.
    }
  }

  const channels: ChannelItem[] = payload
    ? [
        { key: 'whatsapp', label: t('playerInvites.channelWhatsapp'), icon: MessageCircle, onPress: () => void openChannelShare('whatsapp', payload) },
        { key: 'telegram', label: t('playerInvites.channelTelegram'), icon: Send, onPress: () => void openChannelShare('telegram', payload) },
        { key: 'email', label: t('playerInvites.channelEmail'), icon: Mail, onPress: () => void openChannelShare('email', payload) },
        { key: 'more', label: t('playerInvites.channelMore'), icon: Ellipsis, onPress: () => void shareText(payload.message, payload.subject) },
      ]
    : [];

  return (
    <Sheet visible={invite !== null} title={title} onClose={onClose}>
      {invite && payload ? (
        <View style={s.body}>
          <Text muted style={s.subtitle}>
            {t('playerInvites.sheetSubtitle', { team: invite.teamName, context: invite.contextName })}
          </Text>
          <View style={s.codeBox}>
            <View style={s.codeMeta}>
              <Text muted style={s.codeLabel}>{t('playerInvites.codeLabel')}</Text>
              <Text selectable style={s.codeValue}>{payload.displayCode}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('playerInvites.copyCode')}
              onPress={() => void copyValue('code', payload.displayCode)}
              style={({ pressed }) => [s.copyBtn, pressed && s.pressed]}
            >
              {copiedKind === 'code' ? <Check size={sizes.iconSmall} color={colors.link} /> : <Copy size={sizes.iconSmall} color={colors.text} />}
              <Text style={[s.copyBtnText, copiedKind === 'code' && { color: colors.link }]}>
                {copiedKind === 'code' ? t('playerInvites.copied') : t('playerInvites.copyCode')}
              </Text>
            </Pressable>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('playerInvites.copyLink')}
            onPress={() => void copyValue('link', payload.url)}
            style={({ pressed }) => [s.linkRow, pressed && s.pressed]}
          >
            {copiedKind === 'link' ? <Check size={sizes.iconSmall} color={colors.link} /> : <Link2 size={sizes.iconSmall} color={colors.textMuted} />}
            <Text muted numberOfLines={1} style={s.linkText}>{payload.url}</Text>
            <Text style={[s.linkAction, copiedKind === 'link' && { color: colors.link }]}>
              {copiedKind === 'link' ? t('playerInvites.linkCopied') : t('playerInvites.copyLink')}
            </Text>
          </Pressable>
          <View style={s.channelRow}>
            {channels.map((ch) => {
              const Icon = ch.icon;
              return (
                <Pressable key={ch.key} accessibilityRole="button" accessibilityLabel={ch.label} onPress={ch.onPress} style={({ pressed }) => [s.channelTile, pressed && s.pressed]}>
                  <View style={s.channelIcon}><Icon size={sizes.icon} color={colors.text} /></View>
                  <Text style={s.channelLabel} numberOfLines={1}>{ch.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text variant="caption" muted style={s.hint}>{t('playerInvites.shareHint')}</Text>
          <View style={s.actions}>
            <Button
              label={t('playerInvites.shareViaApps')}
              leading={<Share2 size={sizes.iconSmall} color={colors.primaryText} />}
              onPress={() => void shareText(payload.message, payload.subject)}
            />
            <Button label={t('playerInvites.done')} variant="ghost" onPress={onClose} />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    body: { gap: spacing.md },
    subtitle: typography.bodySm,
    codeBox: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md,
      padding: spacing.lg, borderRadius: radius.md, backgroundColor: c.surfaceRaised, borderWidth: 1, borderColor: c.border,
    },
    codeMeta: { flex: 1, minWidth: 0, gap: dp(2) },
    codeLabel: typography.labelUppercase,
    codeValue: { ...typography.headlineLg, fontVariant: ['tabular-nums'], letterSpacing: 1.5 },
    copyBtn: {
      minHeight: dp(40), flexDirection: 'row', alignItems: 'center', gap: spacing.xs,
      paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
    },
    copyBtnText: typography.labelSm,
    linkRow: { minHeight: dp(44), flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: c.surfaceRaised },
    linkText: { flex: 1, minWidth: 0, ...typography.bodySm },
    linkAction: { ...typography.labelSm, color: c.text },
    channelRow: { flexDirection: 'row', gap: spacing.sm },
    channelTile: { flex: 1, minHeight: dp(68), alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.sm, paddingHorizontal: spacing.xs, borderRadius: radius.md, backgroundColor: c.surfaceRaised },
    channelIcon: { width: dp(36), height: dp(36), borderRadius: radius.pill, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' },
    channelLabel: typography.labelSm,
    hint: { textAlign: 'center' },
    actions: { gap: spacing.xs },
    pressed: { transform: [{ scale: 0.97 }] },
  });
