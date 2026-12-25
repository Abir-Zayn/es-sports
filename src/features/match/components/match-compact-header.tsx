import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import Share2 from 'lucide-react-native/icons/share-2';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, shadows, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

type Props = { title: string; subtitle: string; live: boolean; onBack: () => void; onShare?: () => void };

/** Slim header for the match's inner screens: back chevron, centered match & competition titles with the LIVE chip, share button. */
export function MatchCompactHeader({ title, subtitle, live, onBack, onShare }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  return (
    <View style={[styles.row, { paddingTop: insets.top + spacing.xs }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
        onPress={onBack}
        style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
      >
        <ChevronLeft size={sizes.icon} color={colors.text} strokeWidth={2.2} />
      </Pressable>
      <View style={styles.titles}>
        <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {live || subtitle ? (
          <View style={styles.subline}>
            {live ? (
              <View style={styles.liveChip}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>{t('matchCard.live')}</Text>
              </View>
            ) : null}
            {subtitle ? <Text muted style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
          </View>
        ) : null}
      </View>
      {onShare ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t('match.shareA11y')} onPress={onShare} hitSlop={8}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}>
          <Share2 size={sizes.iconSmall} color={colors.text} strokeWidth={2} />
        </Pressable>
      ) : <View style={styles.spacer} />}
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    row: {
      paddingHorizontal: sizes.gutter,
      paddingBottom: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    iconBtn: {
      width: sizes.iconButton, height: sizes.iconButton, alignItems: 'center', justifyContent: 'center',
      borderRadius: radius.pill, backgroundColor: colors.surface, ...shadows.iconButton,
    },
    pressed: { transform: [{ scale: 0.95 }] },
    titles: { flex: 1, minWidth: 0, alignItems: 'center', gap: dp(2) },
    title: { ...typography.headlineLg, textAlign: 'center', color: colors.text },
    subline: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    subtitle: { ...typography.bodySm, flexShrink: 1, textAlign: 'center' },
    liveChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: dp(5),
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radius.pill,
      backgroundColor: colors.dangerSoft,
    },
    // Same width as the back button, so the titles stay centred when there is nothing to share.
    spacer: { width: sizes.iconButton },
    liveDot: { width: dp(6), height: dp(6), borderRadius: radius.pill, backgroundColor: colors.live },
    liveText: { ...typography.labelSm, color: colors.dangerSoftText },
  });
