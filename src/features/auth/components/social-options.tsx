import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ErrorSnackbar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, spacing, useThemedStyles, type Palette } from '@/theme';

import { signInWithGoogle } from '../server/google-auth';

const googleG = require('../../../../assets/images/google-g.png');

/** Google, for both sign-in and first-time sign-up. Phone login joins it here once an SMS provider is set up. */
export function SocialOptions() {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const [error, setError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const inFlight = useRef(false);

  async function google() {
    if (inFlight.current) return;
    inFlight.current = true;
    setError(null);
    setGoogleLoading(true);
    const result = await signInWithGoogle();
    setGoogleLoading(false);
    inFlight.current = false;
    // On success the session guard navigates once Supabase emits SIGNED_IN.
    if (!result.ok && !result.cancelled) setError(result.message);
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.divider}>
        <View style={styles.line} />
        <Text variant="caption" muted>{t('auth.or')}</Text>
        <View style={styles.line} />
      </View>
      <Button
        variant="secondary"
        label={t('auth.social.google')}
        loading={googleLoading}
        leading={<Image source={googleG} style={styles.logo} contentFit="contain" accessibilityElementsHidden />}
        onPress={google}
      />
      <ErrorSnackbar message={error} />
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    wrap: { gap: spacing.xl },
    divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.outline },
    logo: { width: dp(20), height: dp(20) },
  });
