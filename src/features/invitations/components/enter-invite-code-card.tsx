import * as Clipboard from 'expo-clipboard';
import ClipboardPaste from 'lucide-react-native/icons/clipboard-paste';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, Text, TextField } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { formatInviteCode, normalizeInviteCode } from '../server/player-invites';

type Props = {
  /** Called with the normalised invite code once the user submits a valid-length code. */
  onSubmitCode: (code: string) => void;
  /** Optional secondary dismiss action (used in the one-time post-auth sheet). */
  onSkip?: () => void;
  /** Compact mode omits the title/subtitle when embedded inside a sheet that already has a header. */
  compact?: boolean;
};

/** Input card for entering or pasting an invite code shared by a teammate. */
export function EnterInviteCodeCard({ onSubmitCode, onSkip, compact = false }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const s = useThemedStyles(styles);
  const [raw, setRaw] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function pasteFromClipboard() {
    try {
      const text = await Clipboard.getStringAsync();
      const trimmed = text.trim();
      if (!trimmed) return;
      // Extract code from either a full join URL or a raw code.
      const urlMatch = trimmed.match(/[?&]code=([A-Za-z0-9-]{4,16})/i);
      const tokenMatch = trimmed.match(/claim\/([A-Za-z0-9-]{4,16})/i);
      const candidate = urlMatch?.[1] ?? tokenMatch?.[1] ?? trimmed;
      const clean = normalizeInviteCode(candidate);
      if (clean.length >= 4 && clean.length <= 12) {
        setRaw(formatInviteCode(clean));
        setError(null);
      }
    } catch {
      // Ignore clipboard access denial.
    }
  }

  function handleContinue() {
    const clean = normalizeInviteCode(raw);
    if (clean.length < 4) {
      setError(t('playerInvites.invalidFormat'));
      return;
    }
    setError(null);
    onSubmitCode(clean);
  }

  return (
    <View style={s.root}>
      {!compact ? (
        <View style={s.heading}>
          <Text style={s.title}>{t('playerInvites.enterTitle')}</Text>
          <Text muted style={s.subtitle}>{t('playerInvites.enterSubtitle')}</Text>
        </View>
      ) : (
        <Text muted style={s.subtitle}>{t('playerInvites.enterSubtitle')}</Text>
      )}

      <View style={s.inputRow}>
        <View style={s.fieldWrap}>
          <TextField
            label={t('playerInvites.enterLabel')}
            value={raw}
            onChangeText={(value) => {
              setRaw(value);
              if (error) setError(null);
            }}
            placeholder={t('playerInvites.enterPlaceholder')}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={12}
            error={error ?? undefined}
            returnKeyType="done"
            onSubmitEditing={handleContinue}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('playerInvites.paste')}
          onPress={() => void pasteFromClipboard()}
          style={({ pressed }) => [s.pasteBtn, pressed && s.pressed]}
        >
          <ClipboardPaste size={sizes.iconSmall} color={colors.text} />
          <Text style={s.pasteLabel}>{t('playerInvites.paste')}</Text>
        </Pressable>
      </View>

      <View style={s.actions}>
        <Button label={t('playerInvites.continue')} onPress={handleContinue} />
        {onSkip ? <Button label={t('playerInvites.skip')} variant="ghost" onPress={onSkip} /> : null}
      </View>
    </View>
  );
}

const styles = (c: Palette) =>
  StyleSheet.create({
    root: { gap: spacing.md },
    heading: { gap: dp(2) },
    title: typography.headlineMd,
    subtitle: typography.bodySm,
    inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
    fieldWrap: { flex: 1, minWidth: 0 },
    pasteBtn: {
      height: dp(48),
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      backgroundColor: c.surfaceRaised,
      borderWidth: 1,
      borderColor: c.border,
    },
    pasteLabel: typography.labelSm,
    actions: { gap: spacing.xs },
    pressed: { transform: [{ scale: 0.97 }] },
  });
