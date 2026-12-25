import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand/brand-mark';
import { Button, LanguagePill, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, sp, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { AuthTabs, type AuthTab } from './auth-tabs';

// The splash's batter, so signing in feels like the next step of the same screen.
const batter = require('../../../../assets/images/splash/batter.webp');
// The picture is 900×1132. Only the top part shows: the sheet covers the legs.
const BATTER_WIDTH = dp(212);
const BATTER_HEIGHT = Math.round((BATTER_WIDTH * 1132) / 900);

type Props = {
  title: string;
  subtitle: string;
  children: ReactNode;
  /** Shows the Log in / Create account switch on top of the sheet, with this one selected. */
  tab?: AuthTab;
};

/** Shared frame for every signed-out screen: heading beside the batter, and the form on a sheet below. */
export function AuthLayout({ title, subtitle, children, tab }: Props) {
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);

  return (
    <SafeAreaView style={styles.flex} edges={['top']}>
      <KeyboardAvoidingView style={styles.flex} behavior="padding">
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <Image source={batter} style={styles.batter} contentFit="contain" accessible={false} />
            <View style={styles.topBar}>
              <BrandMark size={dp(30)} />
              <LanguagePill />
            </View>
            <View style={styles.heading}>
              <Text style={styles.title} accessibilityRole="header" maxFontSizeMultiplier={1.2}>{title}</Text>
              <Text muted>{subtitle}</Text>
            </View>
          </View>
          <SafeAreaView style={styles.sheet} edges={['bottom']}>
            {tab ? <AuthTabs selected={tab} /> : null}
            {children}
            {tab ? <Button label={t('watch.withoutAccount')} variant="ghost" onPress={() => router.dismissTo('/watch')} /> : null}
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    flex: { flex: 1 },
    content: { flexGrow: 1 },
    hero: { paddingHorizontal: sizes.gutter, paddingTop: spacing.md, paddingBottom: spacing.xl, overflow: 'hidden' },
    batter: { position: 'absolute', top: dp(52), right: -dp(26), width: BATTER_WIDTH, height: BATTER_HEIGHT },
    topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    // Keeps the words clear of the batter. The height fits a two-line title and subtitle, so the sheet stays put between tabs.
    heading: { width: '56%', minHeight: dp(172), justifyContent: 'flex-end', gap: spacing.sm, paddingTop: spacing.xl },
    title: { ...typography.displayMd, fontSize: sp(34), lineHeight: sp(39) },
    sheet: {
      flexGrow: 1,
      gap: spacing.xl,
      paddingHorizontal: sizes.gutter,
      paddingTop: sizes.gutter,
      paddingBottom: spacing.xl,
      borderTopLeftRadius: radius.xl,
      borderTopRightRadius: radius.xl,
      backgroundColor: colors.surface,
    },
  });
