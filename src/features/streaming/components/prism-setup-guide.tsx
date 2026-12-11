import { StyleSheet, View } from 'react-native';

import { Button, showSnackbar, Text } from '@/components/ui';
import { useTranslation, type TranslationKey } from '@/i18n';
import { dp, radius, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { openPrism } from '../utils/prism-links';

const STEPS: TranslationKey[] = ['streaming.prism.step1', 'streaming.prism.step2', 'streaming.prism.step3'];

/** How to go live with PRISM Live Studio, short enough to follow at the ground. */
export function PrismSetupGuide() {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const open = async () => {
    if (!(await openPrism())) showSnackbar(t('streaming.prism.openFailed'));
  };
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.heading}>{t('streaming.prism.title')}</Text>
      {STEPS.map((key, index) => (
        <View key={key} style={styles.step}>
          <View style={styles.number}><Text style={styles.numberText}>{String(index + 1)}</Text></View>
          <Text style={styles.stepText}>{t(key)}</Text>
        </View>
      ))}
      <Text variant="caption" muted>{t('streaming.prism.prereq')}</Text>
      <Button label={t('streaming.prism.open')} variant="secondary" onPress={() => void open()} />
    </View>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: c.surface },
  heading: { ...typography.labelUppercase, color: c.textMuted },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  number: { width: dp(24), height: dp(24), borderRadius: radius.pill, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center' },
  numberText: { ...typography.labelSm, color: c.link },
  stepText: { flex: 1, ...typography.bodyMd },
});
