import { StyleSheet, View } from 'react-native';

import { Button, showSnackbar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { copyText } from '@/lib/copy-text';
import { radius, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { maskedOverlayUrl, overlayUrl } from '../utils/overlay-url';

type Props = {
  token: string | null;
  /** Shown instead of the link when there is no token yet. */
  emptyText: string;
  /** Owner only: issues a new token. Omit to hide the reset button. */
  onRotate?: () => void;
  rotating?: boolean;
};

/** The overlay URL for PRISM, partly hidden on screen, with Copy (full URL) and, for the owner, Reset. */
export function OverlayLinkCard({ token, emptyText, onRotate, rotating = false }: Props) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const copy = async () => {
    if (!token) return;
    showSnackbar(t((await copyText(overlayUrl(token))) ? 'streaming.overlay.copied' : 'streaming.overlay.copyFailed'));
  };
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <View style={styles.link}>
          <Text muted={!token} numberOfLines={1} style={styles.linkText}>{token ? maskedOverlayUrl(token) : emptyText}</Text>
        </View>
        <Button label={t('streaming.overlay.copy')} size="compact" disabled={!token} onPress={() => void copy()} />
      </View>
      {onRotate && token ? (
        <View style={styles.rotate}>
          <Text variant="caption" muted>{t('streaming.overlay.rotateDetail')}</Text>
          <Button label={t('streaming.overlay.rotate')} variant="ghost" size="compact" loading={rotating} onPress={onRotate} />
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  wrap: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  link: { flex: 1, minWidth: 0, minHeight: sizes.field, justifyContent: 'center', paddingHorizontal: sizes.cardPaddingTight,
    borderRadius: radius.md, backgroundColor: c.surfaceRaised },
  linkText: typography.bodyMd,
  rotate: { gap: spacing.xs, alignItems: 'flex-start' },
});
