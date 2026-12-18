import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ClipboardList from 'lucide-react-native/icons/clipboard-list';
import Lock from 'lucide-react-native/icons/lock';
import Shirt from 'lucide-react-native/icons/shirt';
import { StyleSheet, View } from 'react-native';

import { ErrorSnackbar, SectionHeader, SettingsGroup, SettingsRow } from '@/components/ui';
import { spacing } from '@/theme';

import { DatePicker } from '../../create/date-picker';
import { formatDate } from '../../create/draft';
import type { Capabilities } from '../permissions';
import { registrationLabel, registrationStatus } from '../registration';
import type { Roster } from '../types';

type Props = {
  roster: Roster;
  caps: Capabilities;
  busy: boolean;
  error: string | null;
  onSchedule: () => void;
  onSetDeadline: (deadline: string) => void;
  onClose: () => void;
  onReopen: () => void;
  onLock: () => void;
};

/** The schedule, who may join and how big a squad is, as one list. The owner also runs registration from here. */
export function DetailsSection({ roster, caps, busy, error, onSchedule, onSetDeadline, onClose, onReopen, onLock }: Props) {
  const { playersPerSide, minSquad, maxSquad } = roster.squadRules;
  const { deadline, opensOn, closedEarly } = roster.registration;
  const manage = caps.manageRegistration && !roster.locked;
  const tooFew = roster.teams.length < 2;
  return (
    <View style={styles.section}>
      <SectionHeader title="Details" flush />
      <ErrorSnackbar message={error} />
      <SettingsGroup>
        <SettingsRow icon={CalendarDays} label={caps.manageSchedule ? 'Create schedule' : 'View schedule'} value={tooFew ? 'Needs 2 teams' : undefined}
          disabled={busy || tooFew} onPress={onSchedule} />
        <SettingsRow icon={ClipboardList} label="Registration" value={registrationLabel(roster)} />
        {!manage && deadline ? <SettingsRow icon={CalendarDays} label="Deadline" value={formatDate(deadline)} /> : null}
        <SettingsRow icon={Shirt} label="Players a side" value={`${playersPerSide} · squad ${minSquad} to ${maxSquad}`} />
        {manage ? <DatePicker label="Registration deadline" value={deadline} minimumDate={opensOn} onChange={onSetDeadline} /> : null}
        {manage && registrationStatus(roster) === 'open' ? <SettingsRow icon={ClipboardList} label="Close now" disabled={busy} onPress={onClose} /> : null}
        {manage && closedEarly ? <SettingsRow icon={ClipboardList} label="Re-open" disabled={busy} onPress={onReopen} /> : null}
        {manage ? <SettingsRow icon={Lock} label="Lock rosters" disabled={busy} onPress={onLock} /> : null}
      </SettingsGroup>
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.md } });
