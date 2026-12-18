import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIconTile, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

export function ScorerRoleLabel(role: string, t: ReturnType<typeof useTranslation>['t']): string {
  const key = ({
    batter: 'match.role.batter',
    bowler: 'match.role.bowler',
    'all-rounder': 'match.role.allRounder',
    keeper: 'match.role.keeper',
  } as const)[role.toLowerCase()];
  return key ? t(key) : role;
}

export function ScorerFrame({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const s = useThemedStyles(styles);
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.screen, { paddingTop: insets.top + spacing.md, paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {footer ? <View style={s.footer}>{footer}</View> : null}
    </View>
  );
}

export function ScorerHeader({ title, subtitle, onBack, trailing, centered = false }: {
  title: string; subtitle?: string; onBack: () => void; trailing?: ReactNode;
  /** Title and subtitle centred in a pill between the back and trailing buttons. Needs a 40pt trailing button to stay centred. */
  centered?: boolean;
}) {
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  return (
    <View style={s.header}>
      <AppIconTile icon={ChevronLeft} borderRadius={radius.pill} accessibilityLabel={t('common.back')} onPress={onBack} />
      <View style={[s.titleWrap, centered && s.centerWrap]}>
        <View style={centered ? s.centerPill : null}>
          <Text accessibilityRole="header" style={[s.title, centered && s.centerTitle]}>{title}</Text>
          {subtitle ? <Text muted style={[s.caption, centered && s.centerText]}>{subtitle}</Text> : null}
        </View>
      </View>
      {trailing}
    </View>
  );
}

export function ScorerSection({ title, children }: { title: string; children: ReactNode }) {
  const s = useThemedStyles(styles);
  return <View style={s.section}><Text accessibilityRole="header" style={s.sectionTitle}>{title}</Text>{children}</View>;
}

export function ScorerChoice({ label, selected, onPress, disabled, detail, danger = false }: {
  label: string; selected?: boolean; onPress: () => void; disabled?: boolean; detail?: string; danger?: boolean;
}) {
  const s = useThemedStyles(styles);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.choice, selected && s.selected, selected && danger && s.danger, disabled && s.disabled, pressed && s.pressed]}>
      <Text style={s.choiceLabel}>{label}</Text>
      {detail ? <Text muted style={s.caption}>{detail}</Text> : null}
    </Pressable>
  );
}

export function ScorerChips({ children }: { children: ReactNode }) {
  const s = useThemedStyles(styles);
  return <View style={s.chips}>{children}</View>;
}

export function ScorerNotice({ children }: { children: ReactNode }) {
  const s = useThemedStyles(styles);
  return <Text muted style={s.notice} accessibilityLiveRegion="polite">{children}</Text>;
}

const styles = (c: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.background },
  content: { paddingHorizontal: sizes.gutter, gap: sizes.sectionGap, paddingBottom: spacing.xl, flexGrow: 1 },
  footer: { paddingHorizontal: sizes.gutter, paddingTop: spacing.md, gap: spacing.sm },
  header: { flexDirection: 'row', gap: spacing.md, alignItems: 'center', minHeight: sizes.topBar },
  titleWrap: { flex: 1, gap: spacing.xs / 2 },
  centerWrap: { alignItems: 'center' },
  centerPill: { alignItems: 'center', gap: dp(2), paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, borderRadius: radius.pill, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border },
  centerTitle: { ...typography.headlineMd, textAlign: 'center' },
  centerText: { textAlign: 'center' },
  title: typography.headlineLg,
  caption: typography.bodySm,
  section: { gap: spacing.md },
  sectionTitle: { ...typography.labelUppercase, color: c.textMuted },
  choice: { minHeight: dp(48), paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: c.surfaceRaised, justifyContent: 'center', gap: spacing.xs },
  choiceLabel: typography.labelMd,
  selected: { borderColor: c.primary, backgroundColor: c.primarySoft },
  danger: { borderColor: c.danger, backgroundColor: c.dangerSoft },
  disabled: { opacity: 0.4 },
  pressed: { transform: [{ scale: 0.95 }] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  notice: typography.bodySm,
});
