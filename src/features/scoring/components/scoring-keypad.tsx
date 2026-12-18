import Undo2 from 'lucide-react-native/icons/undo-2';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, sp, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

type Props = { disabled: boolean; canUndo: boolean; onRuns: (runs: number) => void; onExtra: (kind: string) => void; onUndo: () => void; onWicket: () => void };
type Kind = 'run' | 'boundary' | 'extra' | 'quiet' | 'out';

const EXTRAS = ['WD', 'NB', 'BYE', 'LB'];
// A six-column grid: every run (boundaries in coral), then extras / dead ball / undo, then OUT across the width. Colours match the ball chips.
const ROWS: { label: string; kind: Kind }[][] = [
  ['0', '1', '2', '3', '4', '6'].map((label) => ({ label, kind: label === '4' || label === '6' ? 'boundary' : 'run' })),
  [...EXTRAS.map((label) => ({ label, kind: 'extra' as const })), { label: 'DEAD', kind: 'quiet' }, { label: 'UNDO', kind: 'quiet' }],
  [{ label: 'OUT', kind: 'out' }],
];

export function ScoringKeypad({ disabled, canUndo, onRuns, onExtra, onUndo, onWicket }: Props) {
  const s = useThemedStyles(styles);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const action = (label: string) => label === 'UNDO' ? onUndo() : label === 'OUT' ? onWicket() : /^\d$/.test(label) ? onRuns(Number(label)) : onExtra(label);
  const displayOf = (label: string) =>
    label === 'DEAD' ? t('scoring.keypad.deadLabel') : label === 'OUT' ? t('scoring.keypad.outLabel') : label;
  const a11yOf = (label: string) => {
    switch (label) {
      case 'UNDO': return t('scoring.keypad.undoA11y');
      case 'OUT': return t('scoring.keypad.outA11y');
      case 'WD': return t('scoring.keypad.wideA11y');
      case 'NB': return t('scoring.keypad.noBallA11y');
      case 'LB': return t('scoring.keypad.legByeA11y');
      case 'DEAD': return t('scoring.keypad.deadA11y');
      case 'BYE': return t('scoring.keypad.byeA11y');
      default: return t('scoring.keypad.runsA11y', { count: label });
    }
  };
  return <View style={s.pad}>
    {ROWS.map((row, i) => <View key={i} style={s.row}>{row.map(({ label, kind }) => {
      const inactive = label === 'UNDO' ? !canUndo : disabled;
      return <Pressable key={label} accessibilityRole="button" accessibilityState={{ disabled: inactive }}
        accessibilityLabel={a11yOf(label)} disabled={inactive} onPress={() => action(label)}
        style={({ pressed }) => [s.key, s[kind], inactive && s.disabled, pressed && s.pressed]}>
        {/* Undo is icon-only so the extras row keeps six equal columns; its accessibility label names it. */}
        {label === 'UNDO' ? <Undo2 size={sizes.icon} color={colors.text} />
          : <Text style={[s.label, s[`${kind}Label` as const]]}>{displayOf(label)}</Text>}
      </Pressable>;
    })}</View>)}
  </View>;
}
const styles = (c: Palette) => StyleSheet.create({
  pad: { gap: spacing.sm }, row: { flexDirection: 'row', gap: spacing.sm },
  key: { flex: 1, flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', alignItems: 'center', borderRadius: radius.md, borderWidth: 1.5, borderColor: 'transparent' },
  label: { ...typography.headlineLg, fontSize: sp(28), lineHeight: sp(34), fontVariant: ['tabular-nums'] },
  run: { minHeight: dp(68), backgroundColor: c.surface, borderColor: c.border },
  runLabel: {},
  boundary: { minHeight: dp(68), backgroundColor: c.primarySoft, borderColor: c.primary },
  boundaryLabel: { color: c.link },
  extra: { minHeight: dp(56), backgroundColor: c.accentSoft },
  extraLabel: { ...typography.labelMd, color: c.accent },
  quiet: { minHeight: dp(56), borderColor: c.border },
  quietLabel: { ...typography.labelMd, color: c.textMuted },
  out: { minHeight: dp(60), backgroundColor: c.dangerSoft, borderColor: c.danger },
  outLabel: { ...typography.headlineLg, color: c.dangerSoftText, letterSpacing: sp(1.2) },
  disabled: { opacity: 0.4 }, pressed: { transform: [{ scale: 0.95 }] },
});
