import MapIcon from 'lucide-react-native/icons/map';
import MapPin from 'lucide-react-native/icons/map-pin';
import { StyleSheet, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { CardDivider, SelectionField, SettingsCard } from '@/features/tournament/create/settings-card';
import { useTranslation } from '@/i18n';
import { spacing } from '@/theme';

import type { PlaceChoice } from '../types';
import { DIVISIONS } from '../utils/place';
import { useAreas } from '../utils/use-areas';

const divisionOptions = DIVISIONS.map((name) => ({ value: name as string, label: name }));

type Props = { value: PlaceChoice; onChange: (place: PlaceChoice) => void };

/** Where a player or team is from: a division, then one of its areas. Changing the division clears the area. */
export function PlaceFields({ value, onChange }: Props) {
  const { t } = useTranslation();
  const areas = useAreas();
  const inDivision = (areas.data ?? []).filter((area) => area.division === value.division);
  // The saved area shows at once, before the list has loaded.
  const listed = value.area && !inDivision.some((area) => area.id === value.area?.id) ? [value.area, ...inDivision] : inDivision;
  const pickArea = (id: number) => {
    const area = listed.find((item) => item.id === id);
    if (area) onChange({ division: area.division, area });
  };
  return (
    <View style={styles.gap}>
      <SettingsCard>
        <SelectionField label={t('places.division')} icon={MapIcon} placeholder={t('places.select')} value={value.division}
          options={divisionOptions} onChange={(division) => { if (division !== value.division) onChange({ division, area: null }); }} />
        {value.division ? (
          <>
            <CardDivider />
            <SelectionField label={t('places.area')} icon={MapPin} placeholder={t(areas.isPending ? 'places.loading' : 'places.select')}
              value={value.area?.id ?? 0} options={listed.map((area) => ({ value: area.id, label: area.name }))} onChange={pickArea} />
          </>
        ) : null}
      </SettingsCard>
      {areas.isError ? (
        <>
          <Text variant="caption" muted accessibilityLiveRegion="polite">{t('places.loadError')}</Text>
          <Button label={t('common.retry')} variant="secondary" loading={areas.isFetching} onPress={() => void areas.refetch()} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({ gap: { gap: spacing.sm } });
