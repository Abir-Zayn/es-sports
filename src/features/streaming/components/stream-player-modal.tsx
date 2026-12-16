import X from 'lucide-react-native/icons/x';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { Button, showSnackbar, SnackbarHost, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { StreamPlatform } from '../types';
import { embedUrl } from '../utils/stream-urls';
import { openExternal } from '../utils/open-external';

export type StreamPlayerTarget = { platform: StreamPlatform; url: string; title: string };

type Props = { target: StreamPlayerTarget | null; onClose: () => void };

/**
 * The live stream inside the app: YouTube as an embed, Facebook through its video plugin. The platform's own app is
 * always one tap away, and Facebook (which may refuse to embed or ask to log in) shows that way out prominently.
 */
export function StreamPlayerModal({ target, onClose }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const embed = target ? embedUrl(target.platform, target.url) : null;
  const open = async () => {
    if (target && !(await openExternal(target.url))) showSnackbar(t('streaming.player.openFailed'));
  };
  const openLabel = t(target?.platform === 'facebook' ? 'streaming.player.openFacebook' : 'streaming.player.openYoutube');
  return (
    <Modal visible={target !== null} animationType="slide" onRequestClose={onClose} onShow={() => setFailed(false)}
      supportedOrientations={['portrait', 'landscape']}>
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.header}>
          <Text variant="heading" numberOfLines={1} style={styles.title}>{target?.title ?? ''}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('streaming.player.close')} onPress={onClose} hitSlop={dp(12)}
            style={styles.close}>
            <X size={sizes.iconSmall} color={colors.text} />
          </Pressable>
        </View>
        {embed && !failed ? (
          <View style={styles.video}>
            <WebView source={{ uri: embed }} style={styles.web} allowsFullscreenVideo allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false} javaScriptEnabled setSupportMultipleWindows={false}
              onError={() => setFailed(true)} onHttpError={() => setFailed(true)} />
          </View>
        ) : (
          <View style={[styles.video, styles.fallback]}>
            <Text style={styles.fallbackText}>{t(embed ? 'streaming.player.loadFailed' : 'streaming.player.channelOnly')}</Text>
          </View>
        )}
        <View style={styles.actions}>
          {target?.platform === 'facebook' ? <Text muted style={styles.help}>{t('streaming.player.fbHelp')}</Text> : null}
          <Button label={openLabel} variant={target?.platform === 'facebook' || !embed || failed ? 'primary' : 'secondary'}
            onPress={() => void open()} />
        </View>
      </View>
      {/* A Modal is its own window, so it needs its own snackbar. */}
      <SnackbarHost />
    </Modal>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.background, gap: spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingTop: spacing.md },
  title: { flex: 1, minWidth: 0 },
  close: { width: dp(40), height: dp(40), borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surfaceRaised },
  video: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000' },
  web: { flex: 1, backgroundColor: '#000' },
  fallback: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  fallbackText: { ...typography.bodyMd, color: '#FFF', textAlign: 'center' },
  actions: { gap: spacing.md, paddingHorizontal: sizes.gutter },
  help: { ...typography.bodyMd, textAlign: 'center' },
});
