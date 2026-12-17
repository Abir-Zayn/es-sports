import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import { StyleSheet, View } from 'react-native';

import { AppIconTile } from '@/components/ui/app-icon-tile';
import { Text } from '@/components/ui/text';
import { useTranslation } from '@/i18n';
import { dp, radius, shadows, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

type Props = {
  title: string;
  /** The current step, from 1. */
  step: number;
  total: number;
  onBack: () => void;
  /** Read by screen readers. Defaults to "Back". */
  backLabel?: string;
};

/** Back on the left and the title centred in a pill, with a dot per step; the current step's dot is the wide one. */
export function StepHeader({ title, step, total, onBack, backLabel }: Props) {
  const s = useThemedStyles(styles);
  const { colors } = useTheme();
  const { t } = useTranslation();
  return <View style={s.header}>
    <AppIconTile icon={ChevronLeft} backgroundColor={colors.surface} elevated accessibilityLabel={backLabel ?? t('common.back')} onPress={onBack} />
    <View style={s.middle}>
      <View style={s.pill}>
        <Text accessibilityRole="header" style={s.title}>{title}</Text>
        <View style={s.dots} accessible accessibilityLabel={t('common.stepA11y', { step, total })}>
          {Array.from({ length: total }, (_, index) => index + 1).map((n) => <View key={n} style={[s.dot, n === step && s.dotOn]} />)}
        </View>
      </View>
    </View>
    {/* As wide as the back button, so the pill is centred on the screen. */}
    <View style={s.spacer} />
  </View>;
}

const styles = (c: Palette) => StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
  middle: { flex: 1, alignItems: 'center' },
  pill: {
    alignItems: 'center', gap: dp(6), paddingHorizontal: spacing.xl, paddingVertical: dp(10),
    borderRadius: radius.pill, backgroundColor: c.surface, ...shadows.card,
  },
  title: { ...typography.headlineMd, textAlign: 'center' },
  dots: { flexDirection: 'row', gap: spacing.xs },
  dot: { width: dp(6), height: dp(6), borderRadius: radius.pill, backgroundColor: c.outline },
  dotOn: { width: dp(20), backgroundColor: c.primary },
  spacer: { width: sizes.iconButton },
});
