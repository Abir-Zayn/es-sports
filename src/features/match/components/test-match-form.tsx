import { useQuery, useQueryClient } from '@tanstack/react-query';
import MapPin from 'lucide-react-native/icons/map-pin';
import { StyleSheet, View } from 'react-native';

import { Card, SegmentedControl, Text } from '@/components/ui';
import { daysLabel } from '@/features/scoring/result/standing';
import { districtOptions } from '@/features/tournament/create/districts';
import { loadSavedLocations, rememberLocation, savedLocationsKey, type SavedLocation } from '@/features/tournament/create/saved-location';
import { CardDivider, SelectionField, SettingsCard } from '@/features/tournament/create/settings-card';
import { VenueField } from '@/features/tournament/create/venue-field';
import { addVenue, venuesKey } from '@/features/tournament/data/venues-repository';
import { useTranslation } from '@/i18n';
import { dp, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { DAYS_OPTIONS, DAY_OVERS_OPTIONS } from '../utils/friendly-rules';
import { countLabel } from '../utils/live-view';
import { OversPills } from './friendly-setup-form';

type FormatProps = { days: number; overs: number; onDays: (days: number) => void; onOvers: (overs: number) => void };

/** How long a Test lasts: its days, the overs bowled on each, and what that adds up to. */
export function TestFormatCard({ days, overs, onDays, onOvers }: FormatProps) {
  const s = useThemedStyles(styles);
  const { t, locale } = useTranslation();
  return <Card style={s.card}>
    <Text muted style={s.label}>{t('testMatch.daysLabel')}</Text>
    <SegmentedControl options={DAYS_OPTIONS.map((count) => ({ id: String(count), label: daysLabel(count, locale) }))}
      selected={String(days)} onSelect={(id) => onDays(Number(id))} height={dp(48)} accessibilityLabel={t('testMatch.daysLabel')} />
    <View style={s.divider} />
    <Text muted style={s.label}>{t('testMatch.oversPerDayLabel')}</Text>
    <OversPills label={t('testMatch.oversPerDayLabel')} options={DAY_OVERS_OPTIONS} selected={overs} onSelect={onOvers} />
    <Text muted style={s.caption}>{t('testMatch.formatSummary', { oversText: countLabel(days * overs, 'over', locale) })}</Text>
  </Card>;
}

type VenueProps = { userId: string; location: SavedLocation; onChange: (location: SavedLocation) => void };

/** Where the match is played (optional), from the same shared grounds tournaments use. */
export function GroundCard({ userId, location: { city, venue }, onChange }: VenueProps) {
  const client = useQueryClient();
  const saved = useQuery({ queryKey: savedLocationsKey(userId), queryFn: () => loadSavedLocations(userId), enabled: Boolean(userId) });
  const pick = (location: SavedLocation) => {
    onChange(location);
    void rememberLocation(userId, location).then(() => client.invalidateQueries({ queryKey: savedLocationsKey(userId) }));
  };
  // Sharing the ground is a courtesy to others: the match keeps it either way, so a failure is not shown.
  const share = (location: SavedLocation) => void addVenue(location).then(() => client.invalidateQueries({ queryKey: venuesKey }), () => undefined);
  return <SettingsCard>
    <SelectionField label="District" icon={MapPin} placeholder="Select" value={city} options={districtOptions}
      onChange={(next) => { if (next !== city) onChange({ city: next, venue: '' }); }} />
    <CardDivider />
    <VenueField city={city} venue={venue} saved={saved.data ?? []} onPick={pick} onAdd={share} />
  </SettingsCard>;
}

const styles = (c: Palette) => StyleSheet.create({
  card: { gap: spacing.md },
  label: typography.labelUppercase,
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.border },
  caption: typography.bodySm,
});
