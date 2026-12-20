import Armchair from 'lucide-react-native/icons/armchair';
import DoorClosed from 'lucide-react-native/icons/door-closed';
import DoorOpen from 'lucide-react-native/icons/door-open';
import Hourglass from 'lucide-react-native/icons/hourglass';
import LayoutGrid from 'lucide-react-native/icons/layout-grid';
import Repeat from 'lucide-react-native/icons/repeat';
import Ruler from 'lucide-react-native/icons/ruler';
import Shield from 'lucide-react-native/icons/shield';
import Shirt from 'lucide-react-native/icons/shirt';
import Timer from 'lucide-react-native/icons/timer';
import type { ReactNode } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { SectionHeader, Text } from '@/components/ui';
import { dp, spacing, useTheme, useThemedStyles, type Palette } from '@/theme';

import { BallPicker } from './ball-picker';
import { DatePair, DatePicker } from './date-picker';
import { defaultMinOvers, fitTeams, GROUPS, groupSummary, mostOversPerBowler, OVERS, teamRange, type DraftErrors, type TournamentDraft } from './draft';
import { NumberStepperRow } from './number-stepper-row';
import { CardDivider, RowIcon, SettingsCard } from './settings-card';
import { SQUAD_LIMITS } from './squad-formats';

type Props = {
  draft: TournamentDraft; errors: DraftErrors;
  onChange: <K extends keyof TournamentDraft>(key: K, value: TournamentDraft[K]) => void;
};

/** A titled part of the step, with what its numbers add up to, or what is wrong with them, underneath. */
function FormatSection({ title, note, error, children }: { title: string; note?: string; error?: string; children: ReactNode }) {
  const styles = useThemedStyles(createStyles);
  return <View style={styles.section}>
    <SectionHeader title={title} flush />
    {children}
    {error ? <Text variant="caption" style={styles.error} accessibilityLiveRegion="polite">{error}</Text>
      : note ? <Text variant="caption" muted>{note}</Text> : null}
  </View>;
}

/** How each match is played: its overs, its ball, the fewest overs a bowler should bowl, and short pitch. */
export function MatchRulesSection({ draft, onChange }: Props) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const minimum = draft.minOversPerBowler;
  const most = mostOversPerBowler(draft.overs);
  const setOvers = (overs: number) => {
    onChange('overs', overs);
    if (minimum !== null) onChange('minOversPerBowler', Math.min(minimum, mostOversPerBowler(overs)));
  };
  return <FormatSection title="Match rules">
    <SettingsCard>
      <NumberStepperRow layout="hero" label="Overs a side" icon={Timer} unit="overs" value={draft.overs} min={OVERS.min} max={OVERS.max} onChange={setOvers} />
      <CardDivider />
      <BallPicker value={draft.ball} onChange={(ball) => onChange('ball', ball)} />
      <CardDivider />
      <View style={styles.row}>
        <RowIcon icon={Repeat} />
        <View style={styles.flex}>
          <Text>Minimum overs per bowler</Text>
          <Text variant="caption" muted>{minimum === null ? 'Optional. Bowlers can bowl as few overs as they like.'
            : `Anyone who bowls should bowl at least ${minimum}, but never two in a row.`}</Text>
        </View>
        <Switch accessibilityLabel="Minimum overs per bowler" value={minimum !== null}
          onValueChange={(on) => onChange('minOversPerBowler', on ? defaultMinOvers(draft.overs) : null)}
          trackColor={{ false: colors.outline, true: colors.primary }} thumbColor={colors.primaryText} />
      </View>
      {minimum !== null ? <NumberStepperRow label="At least" icon={Hourglass} unit="overs per bowler" value={minimum} min={1} max={most}
        onChange={(value) => onChange('minOversPerBowler', value)} /> : null}
      <CardDivider />
      <View style={styles.row}>
        <RowIcon icon={Ruler} />
        <View style={styles.flex}>
          <Text>Short pitch</Text>
          <Text variant="caption" muted>{draft.shortPitch ? 'A six is out' : 'A six is 6 runs'}</Text>
        </View>
        <Switch accessibilityLabel="Short pitch" value={draft.shortPitch} onValueChange={(on) => onChange('shortPitch', on)}
          trackColor={{ false: colors.outline, true: colors.primary }} thumbColor={colors.primaryText} />
      </View>
    </SettingsCard>
  </FormatSection>;
}

/** The size of the tournament and of each squad. A squad is one side plus its substitutes. */
export function TeamsSections({ draft, errors, onChange }: Props) {
  const styles = useThemedStyles(createStyles);
  const side = draft.playersPerSide;
  const subs = draft.hasBench ? Math.max(0, draft.maxSquad - side) : 0;
  const teams = teamRange(draft.groups);
  const setSquad = (nextSide: number, nextSubs: number) => {
    onChange('sideFormat', 'custom');
    onChange('playersPerSide', nextSide);
    onChange('minSquad', nextSide);
    onChange('maxSquad', Math.min(SQUAD_LIMITS.squadMax, nextSide + nextSubs));
    onChange('hasBench', nextSubs > 0);
  };
  return <>
    <FormatSection title="Tournament size" error={errors.teams} note={groupSummary(draft.teams, draft.groups)}>
      <View style={styles.pair}>
        <View style={styles.flex}><SettingsCard>
          <NumberStepperRow layout="tile" label="Teams" icon={Shield} unit="teams" value={draft.teams} min={teams.min} max={teams.max} onChange={(value) => onChange('teams', value)} />
        </SettingsCard></View>
        <View style={styles.flex}><SettingsCard>
          <NumberStepperRow layout="tile" label="Groups" icon={LayoutGrid} unit="groups" value={draft.groups} min={GROUPS.min} max={GROUPS.max}
            onChange={(groups) => { onChange('groups', groups); onChange('teams', fitTeams(draft.teams, groups)); }} />
        </SettingsCard></View>
      </View>
    </FormatSection>
    <FormatSection title="Squads" error={errors.maxSquad} note={`Each team brings ${side + subs} players${subs > 0 ? `: ${side} play and ${subs} on the bench` : ''}.`}>
      <View style={styles.pair}>
        <View style={styles.flex}><SettingsCard>
          <NumberStepperRow layout="tile" label="Players a side" icon={Shirt} unit="players" value={side} min={SQUAD_LIMITS.sideMin} max={SQUAD_LIMITS.sideMax}
            onChange={(value) => setSquad(value, subs)} />
        </SettingsCard></View>
        <View style={styles.flex}><SettingsCard>
          <NumberStepperRow layout="tile" label="Substitutes" icon={Armchair} unit="substitutes" value={subs} min={0} max={SQUAD_LIMITS.squadMax - side}
            onChange={(value) => setSquad(side, value)} />
        </SettingsCard></View>
      </View>
    </FormatSection>
  </>;
}

/** When team owners may add players. Both dates are optional. */
export function RegistrationSection({ draft, errors, onChange }: Props) {
  return <FormatSection title="Registration">
    <SettingsCard>
      <DatePair>
        <DatePicker label="Opens" icon={DoorOpen} emptyLabel="Now" value={draft.registrationOpens}
          onChange={(value) => onChange('registrationOpens', value)} error={errors.registrationOpens} />
        <DatePicker label="Closes" icon={DoorClosed} emptyLabel="No deadline" value={draft.registrationDeadline} minimumDate={draft.registrationOpens}
          onChange={(value) => onChange('registrationDeadline', value)} error={errors.registrationDeadline} />
      </DatePair>
    </SettingsCard>
  </FormatSection>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  section: { gap: spacing.md },
  row: { minHeight: dp(64), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  flex: { flex: 1, minWidth: 0 },
  pair: { flexDirection: 'row', gap: spacing.md },
  error: { color: colors.dangerSoftText },
});
