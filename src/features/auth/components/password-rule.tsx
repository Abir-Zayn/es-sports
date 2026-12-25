import Check from 'lucide-react-native/icons/check';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, spacing, useTheme, useThemedStyles, type Palette } from '@/theme';

/** The one password rule, shown before it can be broken and ticked off once it is met. */
export function PasswordRule({ met }: { met: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row} accessible accessibilityRole="text" accessibilityState={{ checked: met }}>
      <View style={[styles.dot, met && styles.dotMet]}>
        {met ? <Check size={dp(12)} color={colors.success} strokeWidth={3} /> : null}
      </View>
      <Text variant="caption" muted={!met} style={met && styles.met}>{t('auth.signUp.passwordRule')}</Text>
    </View>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: -spacing.sm },
    dot: {
      width: dp(18),
      height: dp(18),
      borderRadius: radius.pill,
      borderWidth: 1.5,
      borderColor: colors.outline,
      alignItems: 'center',
      justifyContent: 'center',
    },
    dotMet: { borderColor: colors.successSoft, backgroundColor: colors.successSoft },
    met: { color: colors.success },
  });
