import type { PlaceChoice } from '../types';

/** The 8 divisions. The database accepts only these. */
export const DIVISIONS = ['Barishal', 'Chattogram', 'Dhaka', 'Khulna', 'Mymensingh', 'Rajshahi', 'Rangpur', 'Sylhet'] as const;

export const NO_PLACE: PlaceChoice = { division: '', area: null };

type SavedPlace = { areaId?: number | null; area?: string | null; district?: string | null };

/** A saved profile's or team's place as a form choice. A place typed before areas were a list has no id, so it starts empty. */
export function savedPlace({ areaId, area, district }: SavedPlace): PlaceChoice {
  return areaId && area && district ? { division: district, area: { id: areaId, division: district, name: area } } : NO_PLACE;
}

/** A division without an area is only half a place. */
export const isHalfPlace = ({ division, area }: PlaceChoice) => division !== '' && area === null;
