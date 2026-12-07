import CalendarDays from 'lucide-react-native/icons/calendar-days';
import Clock from 'lucide-react-native/icons/clock';
import Layers from 'lucide-react-native/icons/layers';
import ListOrdered from 'lucide-react-native/icons/list-ordered';
import { CardDivider, SelectionField, SettingsCard } from '../../create/settings-card';
import { groundsOf, MAX_GROUNDS, perDayOptions } from '../slots';
import type { SlotSettings } from '../types';
import { NumberInputRow } from './number-input-row';
import { TimeInputRow } from './time-input-row';

type Props = { settings: SlotSettings; onChange: (next: Partial<SlotSettings>) => void; hidePerDay?: boolean;
  /** Group stage only: how many days its matches take. `value` is null until picked. */
  groupDays?: { value: number | null; max: number; onChange: (days: number) => void } };

/** How many matches a day and when the first one starts. Applied the next time the schedule is drawn. */
export function ScheduleSettings({ settings, onChange, hidePerDay, groupDays }: Props) {
  return (
    <SettingsCard>
      {groupDays ? <>
        <SelectionField
          label="Days for group matches"
          icon={CalendarDays}
          value={groupDays.value ?? 0}
          placeholder="Select"
          options={Array.from({ length: groupDays.max }, (_, i) => ({ value: i + 1, label: i === 0 ? '1 day' : `${i + 1} days` }))}
          onChange={groupDays.onChange}
        />
        <CardDivider />
      </> : null}
      {hidePerDay ? null : <><SelectionField
        label="Matches per day"
        icon={ListOrdered}
        value={settings.perDay}
        options={perDayOptions.map((value) => ({ value, label: value === 1 ? '1 match' : `${value} matches` }))}
        onChange={(perDay) => onChange({ perDay })}
      />
      <CardDivider /></>}
      <NumberInputRow label="Matches at the same time" icon={Layers} value={groundsOf(settings)} max={MAX_GROUNDS} onChange={(grounds) => onChange({ grounds })} />
      <CardDivider />
      <TimeInputRow label="First match at" icon={Clock} value={settings.firstStartMin} onChange={(firstStartMin) => onChange({ firstStartMin })} />
    </SettingsCard>
  );
}
