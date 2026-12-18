import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Text } from '@/components/ui';
import { radius, shadows, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

export function SwitchRow({ title, detail, value, onChange, flat = false }: {
  title: string; detail: string; value: boolean; onChange: (value: boolean) => void;
  /** Inside another card: no card of its own. */
  flat?: boolean;
}) {
  const { colors } = useTheme();
  const s = useThemedStyles(styles);
  return <View style={[s.row, flat && s.flat]}>
    {/* The words toggle too. Screen readers use the switch itself, so this is not a second control for them. */}
    <Pressable accessible={false} hitSlop={sizes.cardPaddingTight} onPress={() => onChange(!value)} style={s.text}>
      <Text style={s.title}>{title}</Text><Text muted style={s.detail}>{detail}</Text>
    </Pressable>
    <Switch accessibilityLabel={title} value={value} onValueChange={onChange}
      trackColor={{ false: colors.outline, true: colors.primary }} thumbColor={value ? colors.primaryText : colors.textMuted} />
  </View>;
}
const styles = (c: Palette) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: sizes.cardPaddingTight, borderRadius: radius.lg, backgroundColor: c.surface, ...shadows.card },
  flat: { paddingHorizontal: 0, paddingVertical: spacing.sm, backgroundColor: 'transparent', boxShadow: undefined },
  text: { flex: 1, gap: spacing.xs }, title: typography.labelMd, detail: typography.bodySm,
});
