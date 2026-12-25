import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { useTranslation } from '@/i18n';
import { dp, palettes, radius, sizes, spacing, typography } from '@/theme';

const colors = palettes.dark;
export const BAR_WIDTH = dp(120);
const THUMB = dp(48);
const CHEVRON_OPACITY = [0.35, 0.65, 1] as const;

type Props = {
  /** True when a new visitor should move on by themselves; otherwise a loading bar shows. */
  showContinue: boolean;
  disabled: boolean;
  /** Slides the loading bar's fill along its `BAR_WIDTH` track. */
  barStyle: AnimatedStyle<ViewStyle>;
  onContinue: () => void;
};

/** The bottom of the splash: a Continue pill for signed-out visitors, a loading bar for everyone else. */
export function SplashFooter({ showContinue, disabled, barStyle, onContinue }: Props) {
  const { t } = useTranslation();

  return (
    <View style={styles.footer}>
      {showContinue ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.continue')}
          disabled={disabled}
          onPress={onContinue}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <View style={styles.thumb}>
            <ChevronRight size={sizes.icon} color={colors.text} />
          </View>
          <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t('common.continue')}</Text>
          <View style={styles.chevrons}>
            {CHEVRON_OPACITY.map((opacity) => (
              <ChevronRight key={opacity} size={sizes.iconSmall} color={colors.background} opacity={opacity} style={styles.chevron} />
            ))}
          </View>
        </Pressable>
      ) : (
        <View style={styles.track}>
          <Animated.View style={[styles.fill, barStyle]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // Fixed height, so swapping the bar for the button never moves the artwork.
  footer: { height: dp(60), justifyContent: 'center' },
  button: {
    height: dp(60),
    borderRadius: radius.pill,
    paddingHorizontal: dp(6),
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  // Dark on coral: white is only 2.8:1 here.
  label: { ...typography.headlineMd, flex: 1, textAlign: 'center', color: colors.background },
  chevrons: { width: THUMB, flexDirection: 'row', justifyContent: 'center' },
  chevron: { marginHorizontal: -spacing.xs / 2 },
  track: { alignSelf: 'center', width: BAR_WIDTH, height: dp(4), borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.border },
  fill: { flex: 1, backgroundColor: colors.primary },
});
