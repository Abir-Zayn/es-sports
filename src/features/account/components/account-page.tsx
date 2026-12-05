import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui';
import { sizes, spacing, useThemedStyles, type Palette } from '@/theme';

export function AccountPage({ children, title, back = false }: { children: ReactNode; title: string; back?: boolean }) {
  const styles = useThemedStyles(createStyles);
  return (
    <SafeAreaView style={styles.safe} edges={back ? ['bottom'] : ['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: back, title, headerBackButtonDisplayMode: 'minimal' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!back ? <Text variant="heading" accessibilityRole="header">{title}</Text> : null}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: sizes.gutter, gap: spacing.lg },
});
