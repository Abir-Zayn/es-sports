import { useState } from 'react';

import { Button, Text } from '@/components/ui';
import { NO_PLACE, PlaceFields, useAreas, type Area } from '@/features/places';
import { useTranslation } from '@/i18n';

type Props = {
  /** Saves the place; rejects when it could not be saved. */
  onSave: (area: Area) => Promise<void>;
  onSkip: () => void;
  /** No skip button, unless the areas cannot be loaded or the place cannot be saved: nobody gets stuck here. */
  required: boolean;
};

/** Division and area with a save button, for the "Where do you play from?" question. */
export function PlaceForm({ onSave, onSkip, required }: Props) {
  const { t } = useTranslation();
  const areas = useAreas();
  const [place, setPlace] = useState(NO_PLACE);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function save() {
    if (saving || !place.area) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave(place.area);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Text muted>{t(required ? 'places.requiredBody' : 'places.promptBody')}</Text>
      <PlaceFields value={place} onChange={setPlace} />
      {failed ? <Text variant="caption" accessibilityLiveRegion="polite">{t('profile.edit.saveError')}</Text> : null}
      <Button label={t(required ? 'common.continue' : 'common.save')} disabled={!place.area} loading={saving} onPress={save} />
      {!required || failed || areas.isError
        ? <Button label={t('places.skip')} variant="secondary" disabled={saving} onPress={onSkip} />
        : null}
    </>
  );
}
