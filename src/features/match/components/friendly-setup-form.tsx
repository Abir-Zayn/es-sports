import ChevronRight from 'lucide-react-native/icons/chevron-right';
import Minus from 'lucide-react-native/icons/minus';
import Plus from 'lucide-react-native/icons/plus';
import { Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { AppIconTile, InitialsAvatar, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { initialsOf } from '@/lib/initials';
import { useTypedNumber } from '@/lib/use-typed-number';
import { dp, radius, shadows, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { OVERS_MAX, OVERS_MIN, OVERS_OPTIONS } from '../utils/friendly-rules';
import { countLabel } from '../utils/live-view';

type FormatProps = {
  overs: number;
  /** Null while the limit is off. */
  oversPerBowler: number | null;
  error?: string;
  onOvers: (overs: number) => void;
  onOversPerBowler: (limit: number | null) => void;
};

type PillsProps = { label: string; options: readonly number[]; selected: number; onSelect: (overs: number) => void };

/** Overs as one-tap circles. */
export function OversPills({ label, options, selected, onSelect }: PillsProps) {
  const s = useThemedStyles(styles);
  const { locale } = useTranslation();
  return <View style={s.pills} accessibilityRole="radiogroup" accessibilityLabel={label}>
    {options.map((value) => {
      const on = value === selected;
      return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={countLabel(value, 'over', locale)}
        onPress={() => onSelect(value)} style={({ pressed }) => [s.pill, on && s.pillOn, pressed && s.pressed]}>
        <Text style={[s.pillText, on && s.pillTextOn]}>{value}</Text>
      </Pressable>;
    })}
  </View>;
}

/** Overs typed, stepped or picked from one-tap circles, then an optional limit on how many of them one player may bowl. */
export function FriendlyFormatCard({ overs, oversPerBowler: limit, error, onOvers, onOversPerBowler }: FormatProps) {
  const s = useThemedStyles(styles);
  const { colors } = useTheme();
  const { t, locale } = useTranslation();
  const { typing, step, inputRef, inputProps } = useTypedNumber({ value: overs, min: OVERS_MIN, max: OVERS_MAX, onChange: onOvers });
  const oversHint = t('friendly.form.oversHint', { min: OVERS_MIN, max: OVERS_MAX });
  return <View style={s.card}>
    <View style={s.stepper}>
      <View style={s.stepperText}>
        <Text muted style={s.label}>{t('friendly.form.oversLabel')}</Text>
        <Text muted style={s.caption}>{oversHint}</Text>
      </View>
      <View style={s.stepperControl}>
        <AppIconTile icon={Minus} size={sizes.iconButton} borderRadius={radius.pill} backgroundColor={colors.surface} iconColor={overs > OVERS_MIN ? colors.text : colors.outline}
          accessibilityLabel={t('friendly.form.fewerOversA11y')} onPress={overs > OVERS_MIN ? () => step(overs - 1) : undefined} />
        <TextInput ref={inputRef} {...inputProps} textAlign="center" selectionColor={colors.primary} style={[s.value, s.input, typing && s.inputTyping]}
          accessibilityLabel={t('friendly.form.oversValueA11y', { count: overs })} accessibilityHint={oversHint} />
        <AppIconTile icon={Plus} size={sizes.iconButton} borderRadius={radius.pill} backgroundColor={colors.surface} iconColor={overs < OVERS_MAX ? colors.text : colors.outline}
          accessibilityLabel={t('friendly.form.moreOversA11y')} onPress={overs < OVERS_MAX ? () => step(overs + 1) : undefined} />
      </View>
    </View>
    <OversPills label={t('friendly.form.oversLabel')} options={OVERS_OPTIONS} selected={overs} onSelect={step} />
    <View style={s.divider} />
    <View style={s.stepper}>
      <View style={s.stepperText}>
        <Text style={s.rowTitle}>{t('friendly.form.limitTitle')}</Text>
        <Text muted style={s.caption}>{limit === null ? t('friendly.form.limitOff') : t('friendly.form.limitOn', { limitText: countLabel(limit, 'over', locale) })}</Text>
      </View>
      <Switch accessibilityLabel={t('friendly.form.limitTitle')} value={limit !== null} onValueChange={(on) => onOversPerBowler(on ? Math.ceil(overs / 5) : null)}
        trackColor={{ false: colors.outline, true: colors.primary }} thumbColor={limit !== null ? colors.primaryText : colors.textMuted} />
    </View>
    {limit !== null ? <View style={s.stepper}>
      <Text muted style={[s.stepperText, s.caption]}>{t('friendly.form.limitRange', { max: overs })}</Text>
      <View style={s.stepperControl}>
        <AppIconTile icon={Minus} size={sizes.iconButton} borderRadius={radius.pill} backgroundColor={colors.surface} accessibilityLabel={t('friendly.form.lowerLimitA11y')}
          onPress={limit > 1 ? () => onOversPerBowler(limit - 1) : undefined} />
        <Text style={s.value} accessibilityLabel={t('friendly.form.limitValueA11y', { count: limit })}>{limit}</Text>
        <AppIconTile icon={Plus} size={sizes.iconButton} borderRadius={radius.pill} backgroundColor={colors.surface} accessibilityLabel={t('friendly.form.raiseLimitA11y')}
          onPress={limit < overs ? () => onOversPerBowler(limit + 1) : undefined} />
      </View>
    </View> : null}
    {error ? <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text> : null}
  </View>;
}

type ScorerProps = { name: string; avatarUrl?: string | null; detail: string; error?: string; onPress: () => void };

/** Who may enter the score. Opens a picker of the creator and the app users in either squad. */
export function ScorerAssignmentRow({ name, avatarUrl, detail, error, onPress }: ScorerProps) {
  const s = useThemedStyles(styles);
  const { colors } = useTheme();
  const { t } = useTranslation();
  return <View style={s.group}>
    <Pressable accessibilityRole="button" accessibilityLabel={t('friendly.form.scorerA11y', { name })} onPress={onPress}
      style={({ pressed }) => [s.card, s.row, pressed && s.rowPressed]}>
      <InitialsAvatar label={initialsOf(name)} imageUri={avatarUrl} size={sizes.avatar} />
      <View style={s.rowText}><Text style={s.rowTitle}>{name}</Text><Text muted style={s.caption}>{detail}</Text></View>
      <ChevronRight size={sizes.icon} color={colors.textMuted} />
    </Pressable>
    {error ? <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text> : null}
  </View>;
}

const styles = (c: Palette) => StyleSheet.create({
  group: { gap: spacing.sm },
  card: { gap: spacing.md, padding: sizes.cardPaddingTight, borderRadius: radius.lg, backgroundColor: c.surface, ...shadows.card },
  label: typography.labelUppercase,
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: {
    width: dp(48), height: dp(48), alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.pill, borderWidth: 2, borderColor: 'transparent', backgroundColor: c.surfaceRaised,
  },
  pillOn: { borderColor: c.primary, backgroundColor: c.primarySoft },
  pressed: { transform: [{ scale: 0.95 }] },
  pillText: { ...typography.labelMd, color: c.textMuted, fontVariant: ['tabular-nums'] },
  pillTextOn: { color: c.link },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.border },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepperText: { flex: 1, gap: dp(2) },
  stepperControl: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.xs, borderRadius: radius.pill, backgroundColor: c.surfaceRaised },
  value: { ...typography.headlineLg, minWidth: dp(32), textAlign: 'center', fontVariant: ['tabular-nums'] },
  // The underline says the number can be typed.
  input: { minWidth: dp(44), minHeight: dp(48), paddingVertical: 0, paddingHorizontal: spacing.xs, color: c.text, textDecorationLine: 'underline', textDecorationColor: c.outline },
  inputTyping: { color: c.link },
  caption: typography.bodySm,
  error: { ...typography.bodySm, color: c.danger },
  row: { minHeight: dp(76), flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.lg, paddingHorizontal: spacing.lg },
  rowPressed: { transform: [{ scale: 0.98 }] },
  rowText: { flex: 1, gap: dp(2) },
  rowTitle: typography.headlineMd,
});
