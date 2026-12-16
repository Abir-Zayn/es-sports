import CalendarCheck from 'lucide-react-native/icons/calendar-check';
import DoorClosed from 'lucide-react-native/icons/door-closed';
import DoorOpen from 'lucide-react-native/icons/door-open';
import History from 'lucide-react-native/icons/rotate-ccw-clock';
import MapPin from 'lucide-react-native/icons/map-pin';
import Trophy from 'lucide-react-native/icons/trophy';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ErrorSnackbar, Text } from '@/components/ui';
import { dp, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { CoverPicker, ProfilePhotoPicker } from './cover-picker';
import { DatePair, DatePicker } from './date-picker';
import { districtOptions } from './districts';
import type { DraftErrors, TournamentDraft } from './draft';
import { MatchFormatCard } from './match-format-card';
import type { SavedLocation } from './saved-location';
import { CardDivider, RowIcon, SelectionField, SettingsCard } from './settings-card';
import { VenueField } from './venue-field';

type Props = {
  draft: TournamentDraft; errors: DraftErrors; onBusyChange: (busy: boolean) => void;
  onChange: <K extends keyof TournamentDraft>(key: K, value: TournamentDraft[K]) => void;
  /** Locations used on this device, latest first. The latest is offered while the location is empty. */
  savedLocations: SavedLocation[];
  /** A ground that no list has yet was added. */
  onAddVenue: (location: SavedLocation) => void;
};

export function TournamentFields({ draft, errors, onChange, onBusyChange, savedLocations, onAddVenue }: Props) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [photoError, setPhotoError] = useState('');
  const lastUsed = draft.city || draft.venue ? undefined : savedLocations[0];
  const locationError = errors.city ?? errors.venue;
  const setLocation = ({ city, venue }: SavedLocation) => { onChange('city', city); onChange('venue', venue); };
  return <View style={styles.stack}>
    <View style={styles.artwork}>
      <CoverPicker uri={draft.coverUri} onChange={(uri) => onChange('coverUri', uri)} onBusyChange={onBusyChange} onError={setPhotoError} />
      <ProfilePhotoPicker uri={draft.profileUri} onChange={(uri) => onChange('profileUri', uri)} onBusyChange={onBusyChange} onError={setPhotoError} />
      <ErrorSnackbar message={photoError} />
    </View>
    <SettingsCard>
      <View style={styles.nameRow}>
        <RowIcon icon={Trophy} />
        <TextInput accessibilityLabel="Tournament name" placeholder="Tournament name" placeholderTextColor={colors.textMuted}
          selectionColor={colors.primary} value={draft.name} onChangeText={(name) => onChange('name', name)} maxLength={80}
          multiline autoCapitalize="words" style={styles.name} />
      </View>
      {errors.name ? <Text variant="caption" style={styles.error} accessibilityLiveRegion="polite">{errors.name}</Text> : null}
      <CardDivider />
      <DatePair>
        <DatePicker label="Start date" value={draft.startDate} onChange={(value) => onChange('startDate', value)} error={errors.startDate} />
        <DatePicker label="End date" icon={CalendarCheck} value={draft.endDate} minimumDate={draft.startDate} onChange={(value) => onChange('endDate', value)} error={errors.endDate} />
      </DatePair>
      <CardDivider />
      <SelectionField label="District" icon={MapPin} placeholder="Select" value={draft.city} options={districtOptions}
        onChange={(city) => { if (city !== draft.city) setLocation({ city, venue: '' }); }} />
      <CardDivider />
      <VenueField city={draft.city} venue={draft.venue} saved={savedLocations} onPick={setLocation} onAdd={onAddVenue} />
      {locationError ? <Text variant="caption" style={styles.error} accessibilityLiveRegion="polite">{locationError}</Text> : null}
      {lastUsed ? <>
        <CardDivider />
        <Pressable accessibilityRole="button" accessibilityLabel={`Use ${lastUsed.venue}, ${lastUsed.city}`} onPress={() => setLocation(lastUsed)}
          style={({ pressed }) => [styles.lastUsed, pressed && styles.pressed]}>
          <RowIcon icon={History} />
          <Text muted numberOfLines={1} style={styles.lastUsedPlace}>{`Last used: ${lastUsed.venue}, ${lastUsed.city}`}</Text>
          <Text style={styles.use}>Use</Text>
        </Pressable>
      </> : null}
    </SettingsCard>
    <MatchFormatCard draft={draft} errors={errors} onChange={onChange} />
    <SettingsCard>
      <DatePair>
        <DatePicker label="Registration opens" icon={DoorOpen} emptyLabel="Now" value={draft.registrationOpens}
          onChange={(value) => onChange('registrationOpens', value)} error={errors.registrationOpens} />
        <DatePicker label="Registration closes" icon={DoorClosed} emptyLabel="No deadline" value={draft.registrationDeadline} minimumDate={draft.registrationOpens}
          onChange={(value) => onChange('registrationDeadline', value)} error={errors.registrationDeadline} />
      </DatePair>
    </SettingsCard>
  </View>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  stack: { gap: spacing.lg },
  // Room for the half of the profile photo that hangs below the cover.
  artwork: { paddingBottom: dp(32) },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg },
  name: { ...typography.headlineLg, flex: 1, color: colors.text, paddingHorizontal: 0, paddingVertical: spacing.lg, minHeight: dp(64), textAlignVertical: 'center' },
  error: { color: colors.dangerSoftText, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  lastUsed: { minHeight: dp(52), paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  lastUsedPlace: { flex: 1 },
  use: { ...typography.labelMd, color: colors.link },
  pressed: { opacity: 0.65 },
});
