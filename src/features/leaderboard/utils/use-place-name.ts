import type { PlaceChoice } from '@/features/places';
import { useTranslation } from '@/i18n';

/** Names a place for people: "Halishahar, Chattogram", "Rangpur", or the whole country. */
export function usePlaceName() {
  const { t } = useTranslation();
  return ({ division, area }: PlaceChoice) => (area ? `${area.name}, ${division}` : division || t('leaderboard.country'));
}
