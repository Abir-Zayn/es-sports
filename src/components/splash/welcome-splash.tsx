import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { BrandMark } from '@/components/brand/brand-mark';
import { Text } from '@/components/ui/text';
import { useLocaleHydrated, useTranslation } from '@/i18n';
import { dp, palettes, sizes, sp, spacing, typography } from '@/theme';

import { BAR_WIDTH, SplashFooter } from './splash-footer';

// Always the dark brand screen, whatever the device theme. The native splash (app.json) is this same background.
const colors = palettes.dark;

const MIN_VISIBLE_MS = 1900;
const FADE_OUT_MS = 240;
// Worked out here because animated styles run on the UI thread, where `dp` cannot be called.
const SLIDE_IN = dp(24);
// The layout has fixed places for the text, so very large system fonts are capped here.
const MAX_FONT_SCALE = 1.2;

// Drawn once ahead of time from assets/logo/cricket-batter-*.svg: parsing that 160 KB vector at launch is slow on cheap phones.
const batter = require('../../../assets/images/splash/batter.webp');

const HIGHLIGHTS = [
  { eyebrow: 'splash.scoresEyebrow', title: 'splash.scores' },
  { eyebrow: 'splash.tournamentsEyebrow', title: 'splash.tournaments' },
  { eyebrow: 'splash.statsEyebrow', title: 'splash.stats' },
] as const;

type Props = {
  /** True once everything the first screen needs (the restored session and language) is loaded. */
  ready: boolean;
  /** True for signed-out visitors: the screen stays as a welcome page until they tap Continue. */
  waitForTap: boolean;
  /** Called after the fade-out, when the splash can be unmounted. */
  onDone: () => void;
  /** Called on first layout, when the native splash can hide: the first frames are identical. */
  onShown: () => void;
};

export function WelcomeSplash({ ready, waitForTap, onDone, onShown }: Props) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  // Wait for the saved language, so the text never flips from English to Bangla.
  const textReady = useLocaleHydrated();
  const startedAt = useRef(0);
  const [leaving, setLeaving] = useState(false);

  const entrance = useSharedValue(0);
  const progress = useSharedValue(0);
  const screen = useSharedValue(1);

  useEffect(() => {
    startedAt.current = Date.now();
    progress.set(withTiming(0.8, { duration: 1700, easing: Easing.linear }));
  }, [progress]);

  useEffect(() => {
    if (textReady) entrance.set(withTiming(1, { duration: reduceMotion ? 0 : 500 }));
  }, [textReady, reduceMotion, entrance]);

  const leave = useCallback(() => setLeaving(true), []);

  useEffect(() => {
    if (!ready || waitForTap) return;
    const timer = setTimeout(leave, Math.max(0, MIN_VISIBLE_MS - (Date.now() - startedAt.current)));
    return () => clearTimeout(timer);
  }, [ready, waitForTap, leave]);

  useEffect(() => {
    if (!leaving) return;
    const duration = reduceMotion ? 0 : FADE_OUT_MS;
    progress.set(withTiming(1, { duration, easing: Easing.linear }));
    screen.set(withTiming(0, { duration }));
    const timer = setTimeout(onDone, duration);
    return () => clearTimeout(timer);
  }, [leaving, reduceMotion, onDone, progress, screen]);

  const screenStyle = useAnimatedStyle(() => ({ opacity: screen.value }));
  const barStyle = useAnimatedStyle(() => ({ transform: [{ translateX: (progress.value - 1) * BAR_WIDTH }] }));
  const textStyle = useAnimatedStyle(() => ({ opacity: entrance.value }));
  const batterStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateX: (1 - entrance.value) * SLIDE_IN }],
  }));

  return (
    <Animated.View
      style={[styles.root, { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }, screenStyle]}
      onLayout={onShown}
    >
      <Glow />

      <Animated.View style={textStyle}>
        <View style={styles.logo}>
          <BrandMark size={dp(30)} />
        </View>
        <Text accessibilityRole="header" style={styles.title} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {t('splash.titleTop')}
        </Text>
        <View style={styles.titleRow}>
          <Text style={[styles.title, styles.titleAccent]} maxFontSizeMultiplier={MAX_FONT_SCALE}>{t('splash.titleBottom')}</Text>
          <Text style={styles.tagline} numberOfLines={2} maxFontSizeMultiplier={MAX_FONT_SCALE}>{t('splash.tagline')}</Text>
        </View>
      </Animated.View>

      <View style={styles.stage}>
        <Animated.View style={[styles.batter, batterStyle]}>
          <Image source={batter} style={styles.batterImage} contentFit="contain" contentPosition="right" accessible={false} />
        </Animated.View>
        <Animated.View style={[styles.highlights, textStyle]}>
          {HIGHLIGHTS.map(({ eyebrow, title }) => (
            <View key={title} accessible>
              <Text style={styles.eyebrow} maxFontSizeMultiplier={MAX_FONT_SCALE}>{t(eyebrow)}</Text>
              <Text style={styles.highlight} maxFontSizeMultiplier={MAX_FONT_SCALE}>{t(title)}</Text>
            </View>
          ))}
        </Animated.View>
      </View>

      <SplashFooter showContinue={ready && waitForTap} barStyle={barStyle} onContinue={leave} />
    </Animated.View>
  );
}

/** Soft warm orange radial lights in the top-right and bottom-left corners. Static, so drawn once. */
function Glow() {
  return (
    <>
      <Svg style={styles.glowTopRight} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <RadialGradient id="splashGlowTopRight" cx="100%" cy="0%" rx="100%" ry="100%">
            <Stop offset="0" stopColor={colors.primary} stopOpacity="0.34" />
            <Stop offset="0.5" stopColor={colors.primarySoft} stopOpacity="0.22" />
            <Stop offset="1" stopColor={colors.primary} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#splashGlowTopRight)" />
      </Svg>
      <Svg style={styles.glowBottomLeft} width="100%" height="100%" pointerEvents="none">
        <Defs>
          <RadialGradient id="splashGlowBottomLeft" cx="0%" cy="100%" rx="100%" ry="100%">
            <Stop offset="0" stopColor={colors.primary} stopOpacity="0.24" />
            <Stop offset="0.5" stopColor={colors.primarySoft} stopOpacity="0.18" />
            <Stop offset="1" stopColor={colors.primary} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#splashGlowBottomLeft)" />
      </Svg>
    </>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 100, paddingHorizontal: sizes.gutter, backgroundColor: colors.background },
  glowTopRight: { position: 'absolute', top: 0, right: 0, width: dp(320), height: dp(320) },
  glowBottomLeft: { position: 'absolute', bottom: 0, left: 0, width: dp(300), height: dp(300) },
  logo: { marginBottom: spacing.xl },
  title: { ...typography.displayLg, fontSize: sp(44), lineHeight: sp(52), color: colors.text },
  titleAccent: { color: colors.primary },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tagline: { ...typography.bodyMd, flex: 1, color: colors.textMuted },
  stage: { flex: 1, marginVertical: spacing.md },
  // Bleeds past the right gutter, leaving the gap behind the batter's back leg for the highlights.
  batter: { position: 'absolute', top: 0, bottom: 0, left: 0, right: -sizes.gutter },
  batterImage: { flex: 1 },
  highlights: { position: 'absolute', left: 0, top: '38%', gap: spacing.md },
  eyebrow: { ...typography.bodySm, color: colors.textMuted },
  highlight: { ...typography.headlineMd, color: colors.text },
});
