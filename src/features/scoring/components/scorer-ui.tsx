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
      {trailing ?? (centered ? <View style={s.spacer} /> : null)}
    </View>
  );
}

export function ScorerSection({ title, children }: { title: string; children: ReactNode }) {
  const s = useThemedStyles(styles);
  return <View style={s.section}><Text accessibilityRole="header" style={s.sectionTitle}>{title}</Text>{children}</View>;
}

export function ScorerChoice({ label, selected, onPress, disabled, detail, danger = false, center = false }: {
  label: string; selected?: boolean; onPress: () => void; disabled?: boolean; detail?: string; danger?: boolean;
  /** Centres short labels (a dismissal, a run count) inside an equal-width grid tile. */
  center?: boolean;
}) {
  const s = useThemedStyles(styles);
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.choice, center && s.center, selected && s.selected, selected && danger && s.danger, disabled && s.disabled, pressed && s.pressed]}>
      <Text style={s.choiceLabel}>{label}</Text>
      {detail ? <Text muted style={s.caption}>{detail}</Text> : null}
    </Pressable>
  );
}

/** Equal-width columns, so choices line up in rows instead of wrapping to ragged widths. The last row is padded. */
export function ScorerGrid({ columns, children }: { columns: number; children: ReactNode[] }) {
  const s = useThemedStyles(styles);
  const cells = children.filter(Boolean);
  const rows = Array.from({ length: Math.ceil(cells.length / columns) }, (_, r) => cells.slice(r * columns, r * columns + columns));
  return <View style={s.grid}>{rows.map((row, r) => <View key={r} style={s.gridRow}>
    {row.map((cell, i) => <View key={i} style={s.gridCell}>{cell}</View>)}
    {Array.from({ length: columns - row.length }, (_, i) => <View key={`pad-${i}`} style={s.gridCell} />)}
  </View>)}</View>;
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
  center: { alignItems: 'center' },
  selected: { borderColor: c.primary, backgroundColor: c.primarySoft },
  danger: { borderColor: c.danger, backgroundColor: c.dangerSoft },
  disabled: { opacity: 0.4 },
  pressed: { transform: [{ scale: 0.95 }] },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grid: { gap: spacing.sm }, gridRow: { flexDirection: 'row', gap: spacing.sm }, gridCell: { flex: 1, minWidth: 0 },
  spacer: { width: sizes.iconButton },
  notice: typography.bodySm,
});
