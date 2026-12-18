import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import type { StreamPlatform, TournamentStream } from '../types';
import { StreamPlayerModal, type StreamPlayerTarget } from './stream-player-modal';

type Props = { stream: TournamentStream | null | undefined; title: string };

/** "LIVE" with a button per platform that has a link. Nothing at all while the stream is not live. */
export function LiveStreamBanner({ stream, title }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const [target, setTarget] = useState<StreamPlayerTarget | null>(null);
  if (!stream?.isLive) return null;
  const links: { platform: StreamPlatform; url: string | null }[] = [
    { platform: 'youtube', url: stream.youtubeUrl },
    { platform: 'facebook', url: stream.facebookUrl },
  ];
  const available = links.filter((link): link is { platform: StreamPlatform; url: string } => Boolean(link.url));
  if (available.length === 0) return null;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={[styles.pill, { backgroundColor: colors.live }]}>
          <View style={[styles.dot, { backgroundColor: colors.onLive }]} />
          <Text style={[styles.pillText, { color: colors.onLive }]}>{t('streaming.banner.live')}</Text>
        </View>
        <Text style={styles.title}>{t('streaming.banner.title')}</Text>
      </View>
      <View style={styles.row}>
        {available.map(({ platform, url }) => {
          const label = t(platform === 'youtube' ? 'streaming.banner.youtube' : 'streaming.banner.facebook');
          return (
            <Pressable key={platform} accessibilityRole="button" accessibilityLabel={t('streaming.banner.watchA11y', { platform: label })}
              onPress={() => setTarget({ platform, url, title })} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
              <Text style={styles.buttonText}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
      {target ? <StreamPlayerModal target={target} onClose={() => setTarget(null)} /> : null}
    </View>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: c.surface },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  dot: { width: dp(8), height: dp(8), borderRadius: radius.pill },
  pillText: typography.labelSm,
  title: { ...typography.labelMd, flex: 1 },
  row: { flexDirection: 'row', gap: spacing.md },
  button: { flex: 1, minHeight: sizes.control, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: c.surfaceRaised },
  pressed: { transform: [{ scale: 0.95 }] },
  buttonText: { ...typography.labelMd, color: c.text },
});
