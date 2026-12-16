import MapPin from 'lucide-react-native/icons/map-pin';
import Plus from 'lucide-react-native/icons/plus';
import Users from 'lucide-react-native/icons/users';
import UsersRound from 'lucide-react-native/icons/users-round';
import Volleyball from 'lucide-react-native/icons/volleyball';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button, ErrorSnackbar, Text } from '@/components/ui';
import { dp, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { CoverPicker, ProfilePhotoPicker } from './cover-picker';
import { DatePicker } from './date-picker';
import { districtOptions } from './districts';
import { fitTeams, GROUPS, OVERS, oversFormatName, oversPresets, teamPresets, teamRange, type DraftErrors, type TournamentDraft } from './draft';
import { NumberChoiceField } from './number-choice-field';
import type { SavedLocation } from './saved-location';
import { CardDivider, SelectionField, SettingsCard } from './settings-card';
import { RegistrationFields, SquadMemberFields } from './squad-format-fields';
import { VenueField } from './venue-field';

type Props = {
  draft: TournamentDraft; errors: DraftErrors; onBusyChange: (busy: boolean) => void; onAddTeams: () => void;
  onChange: <K extends keyof TournamentDraft>(key: K, value: TournamentDraft[K]) => void;
  /** Locations used on this device, latest first. The latest is offered while the location is empty, until dismissed. */
  savedLocations: SavedLocation[]; locationDismissed: boolean; onDismissSavedLocation: () => void;
  /** A ground that no list has yet was added. */
  onAddVenue: (location: SavedLocation) => void;
};

export function TournamentFields({ draft, errors, onChange, onBusyChange, onAddTeams, savedLocations, locationDismissed, onDismissSavedLocation, onAddVenue }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [photoError, setPhotoError] = useState('');
  const savedLocation = locationDismissed ? undefined : savedLocations[0];
  const setLocation = ({ city, venue }: SavedLocation) => { onChange('city', city); onChange('venue', venue); };
  return <View style={styles.stack}>
    <View>
      <View style={styles.artwork}>
        <CoverPicker uri={draft.coverUri} onChange={(uri) => onChange('coverUri', uri)} onBusyChange={onBusyChange} onError={setPhotoError} />
        <ProfilePhotoPicker uri={draft.profileUri} onChange={(uri) => onChange('profileUri', uri)} onBusyChange={onBusyChange} onError={setPhotoError} />
      </View>
      <ErrorSnackbar message={photoError} />
    </View>
    <View style={styles.nameWrap}>
      <TextInput accessibilityLabel="Tournament name" placeholder="Tournament name…" placeholderTextColor={colors.textMuted}
        selectionColor={colors.primary} value={draft.name} onChangeText={(name) => onChange('name', name)} maxLength={80}
        multiline autoCapitalize="words" style={styles.name} />
      {errors.name ? <Text variant="caption" style={styles.error} accessibilityLiveRegion="polite">{errors.name}</Text> : null}
    </View>
    <SettingsCard>
      <DatePicker label="Start date" value={draft.startDate} onChange={(value) => onChange('startDate', value)} error={errors.startDate} />
      <CardDivider />
      <DatePicker label="End date" value={draft.endDate} minimumDate={draft.startDate} onChange={(value) => onChange('endDate', value)} error={errors.endDate} />
    </SettingsCard>
    <SettingsCard>
      <Text style={styles.locationHeading}>Tournament location</Text>
      {savedLocation && !draft.city && !draft.venue ? <View style={styles.prompt} accessibilityLiveRegion="polite">
        <Text variant="caption" muted style={styles.promptText}>Use your last location?</Text>
        <Text style={styles.promptText}>{`${savedLocation.city} · ${savedLocation.venue}`}</Text>
        <View style={styles.promptActions}>
          <Button label="No" variant="ghost" size="compact" onPress={onDismissSavedLocation} />
          <Button label="Yes, fill it in" variant="secondary" size="compact"
            onPress={() => setLocation(savedLocation)} />
        </View>
      </View> : null}
      <SelectionField label="District" icon={MapPin} placeholder="Select district" value={draft.city} options={districtOptions}
        onChange={(city) => { if (city !== draft.city) setLocation({ city, venue: '' }); }} />
      <CardDivider />
      <VenueField city={draft.city} venue={draft.venue} saved={savedLocations} onPick={setLocation} onAdd={onAddVenue} />
      {errors.city || errors.venue ? <Text variant="caption" style={[styles.error, styles.locationError]} accessibilityLiveRegion="polite">{errors.city ?? errors.venue}</Text> : null}
    </SettingsCard>
    <SettingsCard>
      <NumberChoiceField label="Overs" icon={Volleyball} unit="overs" value={draft.overs} min={OVERS.min} max={OVERS.max}
        presets={oversPresets} describe={oversFormatName} editable onChange={(value) => onChange('overs', value)} />
      <CardDivider />
      <NumberChoiceField label="Total Groups" icon={UsersRound} unit="groups" value={draft.groups} min={GROUPS.min} max={GROUPS.max}
        presets={[1, 2, 3, 4, 6, 8]}
        onChange={(groups) => { onChange('groups', groups); onChange('teams', fitTeams(draft.teams, groups)); }} />
      <CardDivider />
      <NumberChoiceField label="Total Teams" icon={Users} unit="teams" value={draft.teams} {...teamRange(draft.groups)}
        presets={teamPresets(draft.groups)} onChange={(value) => onChange('teams', value)} />
      {errors.teams ? <Text variant="caption" style={[styles.error, styles.locationError]} accessibilityLiveRegion="polite">{errors.teams}</Text> : null}
      <SquadMemberFields draft={draft} errors={errors} onChange={onChange} />
    </SettingsCard>
    <RegistrationFields draft={draft} errors={errors} onChange={onChange} />
    <SettingsCard>
      <Pressable accessibilityRole="button" accessibilityLabel="Add teams and staff" onPress={onAddTeams}
        style={({ pressed }) => [styles.addTeams, pressed && styles.pressed]}>
        <Users size={dp(20)} color={colors.textMuted} strokeWidth={1.6} />
        <View style={styles.addCopy}><Text>Add teams</Text><Text variant="caption" muted>Publishes the tournament, then create teams and invite owners and moderators</Text></View>
        <Plus size={dp(20)} color={colors.link} />
      </Pressable>
    </SettingsCard>
  </View>;
}
const createStyles = (colors: Palette) => StyleSheet.create({
  stack: { gap: spacing.xl }, nameWrap: { gap: spacing.sm },
  artwork: { paddingBottom: dp(28) },
  name: { ...typography.headlineLg, color: colors.text, paddingVertical: spacing.sm, paddingHorizontal: 0, minHeight: dp(48), textAlignVertical: 'center' },
  locationHeading: { textAlign: 'center', padding: spacing.lg, paddingBottom: 0 },
  prompt: { gap: spacing.xs, marginHorizontal: spacing.lg, marginTop: spacing.md, padding: spacing.md, borderRadius: dp(12), backgroundColor: colors.primarySoft },
  promptText: { textAlign: 'center' }, promptActions: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.xs },
  error: { color: colors.dangerSoftText }, locationError: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  addTeams: { minHeight: dp(76), padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md }, addCopy: { flex: 1, gap: spacing.xs },
  pressed: { transform: [{ scale: 0.95 }] },
});
