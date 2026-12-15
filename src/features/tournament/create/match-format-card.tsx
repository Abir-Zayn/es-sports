import Armchair from 'lucide-react-native/icons/armchair';
import DoorClosed from 'lucide-react-native/icons/door-closed';
import DoorOpen from 'lucide-react-native/icons/door-open';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import Shield from 'lucide-react-native/icons/shield';
import Shirt from 'lucide-react-native/icons/shirt';
import Timer from 'lucide-react-native/icons/timer';
import { StyleSheet, View } from 'react-native';

import { BallIcon } from '@/components/navigation/ball-icon';
import { SegmentedControl, Text } from '@/components/ui';
import { dp, spacing, useThemedStyles, type Palette } from '@/theme';

import { DatePair, DatePicker } from './date-picker';
import { fitTeams, GROUPS, OVERS, teamRange, type DraftErrors, type TournamentDraft } from './draft';
import { NumberStepperRow } from './number-stepper-row';
import { CardDivider, RowIcon, SettingsCard } from './settings-card';
import { SQUAD_LIMITS } from './squad-formats';

type Props = {
  draft: TournamentDraft; errors: DraftErrors;
  onChange: <K extends keyof TournamentDraft>(key: K, value: TournamentDraft[K]) => void;
};

const BALLS = [{ id: 'Tennis', label: 'Tennis' }, { id: 'Leather', label: 'Leather' }] satisfies { id: TournamentDraft['ball']; label: string }[];

/** The match rules and the size of the tournament. A squad is one side plus its substitutes. */
export function MatchFormatCard({ draft, errors, onChange }: Props) {
  const styles = useThemedStyles(createStyles);
  const side = draft.playersPerSide;
  const subs = draft.hasBench ? Math.max(0, draft.maxSquad - side) : 0;
  const teams = teamRange(draft.groups);
  const problem = errors.teams ?? errors.maxSquad;
  const setSquad = (nextSide: number, nextSubs: number) => {
    onChange('sideFormat', 'custom');
    onChange('playersPerSide', nextSide);
    onChange('minSquad', nextSide);
    onChange('maxSquad', Math.min(SQUAD_LIMITS.squadMax, nextSide + nextSubs));
    onChange('hasBench', nextSubs > 0);
  };
  return <SettingsCard>
    <NumberStepperRow label="Overs" icon={Timer} unit="overs" value={draft.overs} min={OVERS.min} max={OVERS.max} onChange={(value) => onChange('overs', value)} />
    <CardDivider />
    <View style={styles.row}>
      <RowIcon icon={BallIcon} />
      <Text style={styles.label}>Ball</Text>
      <View style={styles.choice}>
        <SegmentedControl accessibilityLabel="Ball" options={BALLS} selected={draft.ball} onSelect={(ball) => onChange('ball', ball)} height={dp(40)} />
      </View>
    </View>
    <CardDivider />
    <NumberStepperRow label="Teams" icon={Shield} unit="teams" value={draft.teams} min={teams.min} max={teams.max} onChange={(value) => onChange('teams', value)} />
    <CardDivider />
    <NumberStepperRow label="Groups" icon={LayoutGrid} unit="groups" value={draft.groups} min={GROUPS.min} max={GROUPS.max}
      onChange={(groups) => { onChange('groups', groups); onChange('teams', fitTeams(draft.teams, groups)); }} />
    <CardDivider />
    <NumberStepperRow label="Players a side" icon={Shirt} unit="players" value={side} min={SQUAD_LIMITS.sideMin} max={SQUAD_LIMITS.sideMax}
      onChange={(value) => setSquad(value, subs)} />
    <CardDivider />
    <NumberStepperRow label="Substitutes" icon={Armchair} unit="substitutes" value={subs} min={0} max={SQUAD_LIMITS.squadMax - side}
      onChange={(value) => setSquad(side, value)} />
    {problem ? <Text variant="caption" style={styles.error} accessibilityLiveRegion="polite">{problem}</Text> : null}
  </SettingsCard>;
}

/** When team owners may add players. Both dates are optional. */
export function RegistrationCard({ draft, errors, onChange }: Props) {
  return <SettingsCard>
    <DatePair>
      <DatePicker label="Registration opens" icon={DoorOpen} emptyLabel="Now" value={draft.registrationOpens}
        onChange={(value) => onChange('registrationOpens', value)} error={errors.registrationOpens} />
      <DatePicker label="Registration closes" icon={DoorClosed} emptyLabel="No deadline" value={draft.registrationDeadline} minimumDate={draft.registrationOpens}
        onChange={(value) => onChange('registrationDeadline', value)} error={errors.registrationDeadline} />
    </DatePair>
  </SettingsCard>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  row: { minHeight: dp(64), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  label: { flex: 1 },
  choice: { width: dp(184) },
  error: { color: colors.dangerSoftText, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
});
