import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

import { Button } from '@/components/ui/button';
import { useTranslation } from '@/i18n';
import { dp, palettes, radius } from '@/theme';

const colors = palettes.dark;
export const BAR_WIDTH = dp(120);

type Props = {
  /** True when a new visitor should move on by themselves; otherwise a loading bar shows. */
  showContinue: boolean;
  /** Slides the loading bar's fill along its `BAR_WIDTH` track. */
  barStyle: AnimatedStyle<ViewStyle>;
  onContinue: () => void;
};

/** The bottom of the splash: a Continue button for signed-out visitors, a loading bar for everyone else. */
export function SplashFooter({ showContinue, barStyle, onContinue }: Props) {
  const { t } = useTranslation();

  return (
    <View style={styles.footer}>
      {showContinue ? (
        <Button label={t('common.continue')} onPress={onContinue} />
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
  track: { alignSelf: 'center', width: BAR_WIDTH, height: dp(4), borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.border },
  fill: { flex: 1, backgroundColor: colors.primary },
});
