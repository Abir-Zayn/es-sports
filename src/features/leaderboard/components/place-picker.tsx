import Check from 'lucide-react-native/icons/check';
import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import MapPin from 'lucide-react-native/icons/map-pin';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, SearchField, Text } from '@/components/ui';
import { DIVISIONS, NO_PLACE, useAreas, type PlaceChoice } from '@/features/places';
import { Sheet } from '@/features/tournament/roster/components/sheet';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { usePlaceName } from '../utils/use-place-name';

type Props = {
  place: PlaceChoice; onChange: (place: PlaceChoice) => void;
  /** The viewer's own place, offered first; empty until they add one. */
  home: PlaceChoice;
  onAddHome: () => void;
};

/** Whose results to rank: a button naming the place, opening every division and area in the country. */
export function PlacePicker({ place, onChange, home, onAddHome }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const placeName = usePlaceName();
  const areas = useAreas();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  /** The division whose areas are listed; empty for the list of divisions. */
  const [inside, setInside] = useState('');

  const close = () => { setOpen(false); setQuery(''); setInside(''); };
  const pick = (next: PlaceChoice) => { onChange(next); close(); };
  const typed = query.trim().toLowerCase();
  const matches = (name: string) => name.toLowerCase().includes(typed);

  function row(choice: PlaceChoice, label: string, note?: string) {
    const on = choice.division === place.division && choice.area?.id === place.area?.id;
    return (
      <Pressable key={`${choice.division}-${choice.area?.id ?? 'all'}`} accessibilityRole="radio" accessibilityState={{ checked: on }}
        accessibilityLabel={note ? `${label}, ${note}` : label} onPress={() => pick(choice)}
        style={({ pressed }) => [styles.row, on && styles.rowOn, pressed && styles.pressed]}>
        <View style={styles.names}>
          <Text style={styles.name} numberOfLines={1}>{label}</Text>
          {note ? <Text variant="caption" muted numberOfLines={1}>{note}</Text> : null}
        </View>
        {on ? <Check size={dp(20)} color={colors.link} /> : null}
      </Pressable>
    );
  }
  const divisionRow = (division: string) => (
    <View key={division} style={styles.pair}>
      <View style={styles.grow}>{row({ division, area: null }, division)}</View>
      <Pressable accessibilityRole="button" accessibilityLabel={t('leaderboard.areasOf', { place: division })} onPress={() => { setInside(division); setQuery(''); }}
        style={({ pressed }) => [styles.areas, pressed && styles.pressed]}>
        <Text style={styles.areasText}>{t('leaderboard.areas')}</Text>
        <ChevronRight size={sizes.iconSmall} color={colors.link} />
      </Pressable>
    </View>
  );
  const areaRows = (list: NonNullable<typeof areas.data>, withDivision: boolean) =>
    list.map((area) => row({ division: area.division, area }, area.name, withDivision ? area.division : undefined));
  const heading = (label: string) => <Text variant="caption" muted accessibilityRole="header" style={styles.heading}>{label}</Text>;

  function content() {
    const all = areas.data ?? [];
    const areasProblem = areas.isError
      ? <View style={styles.list}><Text variant="caption" muted>{t('places.loadError')}</Text><Button label={t('common.retry')} variant="secondary" loading={areas.isFetching} onPress={() => void areas.refetch()} /></View>
      : areas.isPending ? <Text variant="caption" muted>{t('places.loading')}</Text> : null;
    if (typed) {
      const divisions = DIVISIONS.filter(matches);
      const found = all.filter((area) => matches(area.name));
      return (
        <>
          {divisions.map(divisionRow)}
          {areaRows(found, true)}
          {areasProblem ?? (divisions.length + found.length === 0 ? <Text muted style={styles.none}>{t('leaderboard.noPlaceFound', { query: query.trim() })}</Text> : null)}
        </>
      );
    }
    if (inside) {
      return (
        <>
          <Pressable accessibilityRole="button" onPress={() => setInside('')} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <ChevronLeft size={dp(20)} color={colors.link} />
            <Text style={styles.backText}>{t('leaderboard.allDivisions')}</Text>
          </Pressable>
          {row({ division: inside, area: null }, t('leaderboard.allOf', { place: inside }))}
          {areasProblem ?? areaRows(all.filter((area) => area.division === inside), false)}
        </>
      );
    }
    return (
      <>
        {row(NO_PLACE, t('leaderboard.country'))}
        {heading(t('leaderboard.yourPlace'))}
        {home.area
          ? row(home, home.area.name, home.division)
          : <Button label={t('leaderboard.addAreaTitle')} variant="secondary" onPress={() => { close(); onAddHome(); }} />}
        {heading(t('leaderboard.divisions'))}
        {DIVISIONS.map(divisionRow)}
      </>
    );
  }

  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t('leaderboard.placeA11y')}, ${placeName(place)}`} onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <MapPin size={dp(18)} color={colors.link} />
        <Text style={styles.buttonText} numberOfLines={1}>{placeName(place)}</Text>
        <ChevronDown size={sizes.iconSmall} color={colors.textMuted} />
      </Pressable>
      <Sheet visible={open} title={t('leaderboard.placeTitle')} onClose={close} fill>
        <View style={styles.search}><SearchField value={query} onChangeText={setQuery} placeholder={t('leaderboard.searchPlace')} /></View>
        {/* Keyed by step, so a division's areas start from the top. */}
        <ScrollView key={inside} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.list}>
          {open ? content() : null}
        </ScrollView>
      </Sheet>
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    button: {
      flex: 1, minWidth: 0, minHeight: dp(48), flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg,
      borderRadius: radius.pill, backgroundColor: colors.surfaceRaised,
    },
    buttonText: { ...typography.bodyMd, flex: 1 },
    pressed: { opacity: 0.6 },
    // The field stretches along its row, so it needs one of its own.
    search: { flexDirection: 'row' },
    list: { gap: spacing.xs, paddingBottom: spacing.xl },
    heading: { paddingTop: spacing.sm },
    pair: { flexDirection: 'row', gap: spacing.sm },
    grow: { flex: 1, minWidth: 0 },
    row: {
      minHeight: dp(48), flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs,
      borderRadius: radius.md, borderWidth: 2, borderColor: 'transparent', backgroundColor: colors.surfaceRaised,
    },
    rowOn: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
    names: { flex: 1, minWidth: 0 },
    name: typography.bodyMd,
    areas: { minHeight: dp(48), flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md },
    areasText: { ...typography.labelMd, color: colors.link },
    back: { minHeight: dp(48), flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    backText: { ...typography.labelMd, color: colors.link },
    none: { textAlign: 'center', paddingVertical: spacing.xl },
  });
