import { useQuery } from '@tanstack/react-query';
import LandPlot from 'lucide-react-native/icons/land-plot';
import Plus from 'lucide-react-native/icons/plus';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SearchField, Text } from '@/components/ui';
import { dp, radius, sizes, spacing, useTheme, useThemedStyles, type Palette } from '@/theme';

import { fetchVenues, venuesKey } from '../data/venues-repository';
import { Sheet } from '../roster/components/sheet';
import { locationKey, type SavedLocation } from './saved-location';
import { FieldRow } from './settings-card';

const DEBOUNCE_MS = 300;

type Props = {
  /** The chosen district, or empty to look in every district. */
  city: string;
  venue: string;
  /** Grounds this account used on this device, latest first. They work offline. */
  saved: SavedLocation[];
  onPick: (location: SavedLocation) => void;
  /** A ground that is not listed yet; called along with `onPick`. */
  onAdd: (location: SavedLocation) => void;
};

/** Picks the ground from the user's own and everyone's shared grounds, or adds a new one. */
export function VenueField({ city, venue, saved, onPick, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const pick = (location: SavedLocation) => { onPick(location); setOpen(false); };
  return <>
    <FieldRow label="Ground or venue" icon={LandPlot} value={venue} placeholder="Select or add" onPress={() => setOpen(true)} />
    <Sheet visible={open} title="Ground or venue" onClose={() => setOpen(false)} fill>
      {/* Mounted only while open, so every opening starts a fresh search. */}
      {open ? <VenueSearch city={city} saved={saved} onPick={pick} onAdd={(location) => { onAdd(location); pick(location); }} /> : null}
    </Sheet>
  </>;
}

function VenueSearch({ city, saved, onPick, onAdd }: Omit<Props, 'venue'>) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const name = text.trim().replace(/\s+/g, ' ');
  useEffect(() => {
    const timer = setTimeout(() => setTerm(name), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [name]);
  const shared = useQuery({ queryKey: [...venuesKey, city, term], queryFn: ({ signal }) => fetchVenues(city, term, signal) });
  const matches = (location: SavedLocation) => (!city || location.city === city) && location.venue.toLowerCase().includes(name.toLowerCase());
  const mine = saved.filter(matches);
  const mineKeys = new Set(mine.map(locationKey));
  const others = (shared.data ?? []).filter((location) => matches(location) && !mineKeys.has(locationKey(location)));
  const listed = [...mine, ...others].some((location) => location.venue.toLowerCase() === name.toLowerCase());
  const row = (location: SavedLocation) => <Pressable key={locationKey(location)} accessibilityRole="button"
    accessibilityLabel={`${location.venue}, ${location.city}`} onPress={() => onPick(location)}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <Text variant="headlineMd">{location.venue}</Text>
    <Text variant="caption" muted>{location.city}</Text>
  </Pressable>;
  return <>
    {/* SearchField grows along its parent's main axis; a row makes that its width, not its height. */}
    <View style={styles.searchRow}>
      <SearchField value={text} onChangeText={(value) => setText(value.slice(0, 80))} placeholder="Search or add a ground" autoCapitalize="words" />
    </View>
    <ScrollView style={styles.list} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.results}>
      {name.length < 2 || listed ? null : city ? <Pressable accessibilityRole="button" accessibilityLabel={`Add ${name} in ${city}`}
        onPress={() => onAdd({ city, venue: name })} style={({ pressed }) => [styles.add, pressed && styles.pressed]}>
        <Plus size={dp(20)} color={colors.link} />
        <View style={styles.copy}><Text>{`Add “${name}”`}</Text><Text variant="caption" muted>{`New ground in ${city}. Other organizers can pick it too.`}</Text></View>
      </Pressable> : <Text muted>To add a new ground, close this and select the district first.</Text>}
      {mine.length > 0 ? <><Text variant="caption" muted accessibilityRole="header" style={styles.spaced}>Your grounds</Text>{mine.map(row)}</> : null}
      {others.length > 0 ? <><Text variant="caption" muted accessibilityRole="header" style={styles.spaced}>{city ? `Grounds in ${city}` : 'All grounds'}</Text>{others.map(row)}</> : null}
      {shared.isPending ? <ActivityIndicator color={colors.link} accessibilityLabel="Loading grounds" style={styles.spaced} />
        : mine.length + others.length === 0 && name.length < 2 ? <Text muted style={styles.spaced}>Type a name to add a ground.</Text> : null}
    </ScrollView>
  </>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  searchRow: { flexDirection: 'row' }, list: { flex: 1 }, results: { paddingBottom: spacing.lg }, spaced: { paddingTop: spacing.md },
  row: { minHeight: dp(56), paddingVertical: spacing.md, justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  add: { minHeight: dp(56), padding: sizes.cardPaddingTight, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  copy: { flex: 1, gap: spacing.xs }, pressed: { opacity: 0.65 },
});
