import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { sizes, spacing, useThemedStyles, type Palette } from '@/theme';

/** Fixed under every visitor screen: what an account adds, and the two ways in. */
export function AccountBar() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.bar}>
      <Text variant="caption" muted style={styles.pitch}>{t('watch.pitch')}</Text>
      <View style={styles.actions}>
        <View style={styles.action}><Button label={t('auth.login.submit')} variant="secondary" onPress={() => router.push('/login')} /></View>
        <View style={styles.action}><Button label={t('auth.signUp.submit')} onPress={() => router.push('/sign-up')} /></View>
      </View>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    bar: {
      gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md, backgroundColor: colors.background,
      borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border,
    },
    pitch: { textAlign: 'center' },
    actions: { flexDirection: 'row', gap: spacing.md },
    action: { flex: 1 },
  });
