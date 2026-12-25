import ChartColumn from 'lucide-react-native/icons/chart-column';
import Heart from 'lucide-react-native/icons/heart';
import Trophy from 'lucide-react-native/icons/trophy';
import Users from 'lucide-react-native/icons/users';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { Sheet } from '@/features/tournament/roster/components/sheet';
import { useTranslation } from '@/i18n';
import { dp, sizes, spacing, typography, useTheme } from '@/theme';

const RULES = [
  { icon: Trophy, title: 'hallOfFame.howPlay', note: 'hallOfFame.howPlayNote' },
  { icon: ChartColumn, title: 'hallOfFame.howSystem', note: 'hallOfFame.howSystemNote' },
  { icon: Heart, title: 'hallOfFame.howFans', note: 'hallOfFame.howFansNote' },
  { icon: Users, title: 'hallOfFame.howTeams', note: 'hallOfFame.howTeamsNote' },
] as const;

function Rules() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={styles.rules}>
      {RULES.map(({ icon: Icon, title, note }) => (
        <View key={title} accessible style={styles.rule}>
          <View style={styles.icon}><Icon size={sizes.icon} color={colors.link} strokeWidth={1.75} /></View>
          <View style={styles.words}>
            <Text style={styles.name}>{t(title)}</Text>
            <Text muted>{t(note)}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** How the winners are picked: written out while the board is empty, one tap away once it is not. */
export function HowItWorks({ open }: { open: boolean }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  if (open) {
    return (
      <View style={styles.section}>
        <Text style={styles.heading} accessibilityRole="header">{t('hallOfFame.howTitle')}</Text>
        <Rules />
      </View>
    );
  }
  return (
    <>
      <Button label={t('hallOfFame.howTitle')} variant="ghost" onPress={() => setShown(true)} />
      <Sheet visible={shown} title={t('hallOfFame.howTitle')} onClose={() => setShown(false)}><Rules /></Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.lg },
  heading: typography.headlineLg,
  rules: { gap: spacing.xl },
  rule: { flexDirection: 'row', gap: spacing.lg },
  icon: { width: dp(24), paddingTop: dp(2) },
  words: { flex: 1, gap: dp(2) },
  name: typography.headlineMd,
});
