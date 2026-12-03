import Armchair from 'lucide-react-native/icons/armchair';
import Shirt from 'lucide-react-native/icons/shirt';
import { StyleSheet, Switch, View } from 'react-native';

import { Text } from '@/components/ui';
import { dp, spacing, useTheme, useThemedStyles, type Palette } from '@/theme';

import { DatePicker } from './date-picker';
import type { DraftErrors, TournamentDraft } from './draft';
import { NumberChoiceField } from './number-choice-field';
import { CardDivider, SettingsCard } from './settings-card';
import { SQUAD_LIMITS } from './squad-formats';

type Props = {
  draft: TournamentDraft; errors: DraftErrors;
  onChange: <K extends keyof TournamentDraft>(key: K, value: TournamentDraft[K]) => void;
};

/**
 * Players a side, then an optional bench, as rows inside the teams card.
 * The squad is the side plus the bench: no bench means squads of exactly one side.
 */
export function SquadMemberFields({ draft, errors, onChange }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const side = draft.playersPerSide;
  const bench = Math.max(0, draft.maxSquad - side);
  const setSquad = (nextSide: number, nextBench: number) => {
    onChange('sideFormat', 'custom');
    onChange('playersPerSide', nextSide);
    onChange('minSquad', nextSide);
    onChange('maxSquad', Math.min(SQUAD_LIMITS.squadMax, nextSide + nextBench));
  };
  return <>
    <CardDivider />
    <NumberChoiceField label="Squad members" icon={Shirt} unit="players" value={side} min={SQUAD_LIMITS.sideMin} max={SQUAD_LIMITS.sideMax}
      presets={[6, 8, 10, 11]} onChange={(v) => setSquad(v, draft.hasBench ? bench : 0)} />
    <CardDivider />
    <View style={styles.switchRow}>
      <Armchair size={dp(20)} color={colors.textMuted} strokeWidth={1.6} />
      <View style={styles.switchCopy}><Text>Bench players</Text><Text variant="caption" muted>Substitutes each team may add</Text></View>
      <Switch accessibilityLabel="Bench players" value={draft.hasBench}
        onValueChange={(on) => { onChange('hasBench', on); setSquad(side, 0); }}
        trackColor={{ false: colors.outline, true: colors.primary }} thumbColor={draft.hasBench ? colors.primaryText : colors.textMuted} />
    </View>
    {draft.hasBench ? <NumberChoiceField label="Bench size" icon={Armchair} unit="bench players" value={bench} min={1}
      max={SQUAD_LIMITS.squadMax - side} presets={[1, 2, 3, 4, 5].filter((n) => n <= SQUAD_LIMITS.squadMax - side)}
      onChange={(v) => setSquad(side, v)} /> : null}
    {errors.maxSquad ? <Text variant="caption" style={styles.error} accessibilityLiveRegion="polite">{errors.maxSquad}</Text> : null}
  </>;
}

/** The window in which team owners register players. */
export function RegistrationFields({ draft, errors, onChange }: Props) {
  const styles = useThemedStyles(createStyles);
  return <SettingsCard>
    <DatePicker label="Registration opens" value={draft.registrationOpens} onChange={(v) => onChange('registrationOpens', v)} error={errors.registrationOpens} />
    <CardDivider />
    <DatePicker label="Registration deadline" value={draft.registrationDeadline} minimumDate={draft.registrationOpens}
      onChange={(v) => onChange('registrationDeadline', v)} error={errors.registrationDeadline} />
    <Text variant="caption" muted style={styles.summary}>Team owners add players inside this window. Leave it empty to stay open until the start.</Text>
  </SettingsCard>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  summary: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  error: { color: colors.dangerSoftText, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  switchRow: { minHeight: dp(60), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  switchCopy: { flex: 1, gap: spacing.xs / 2 },
});
