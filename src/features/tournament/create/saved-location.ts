import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { z } from 'zod';

import { BANGLADESH_DISTRICTS } from './districts';

export type SavedLocation = { city: string; venue: string };

export const savedLocationsKey = (userId: string) => ['tournament-saved-locations', userId] as const;
/** The same ground, whatever its letter case. */
export const locationKey = ({ city, venue }: SavedLocation) => `${city}|${venue.toLowerCase()}`;
const storageKey = (userId: string) => `tournament-location-v1.${userId}`;
const MAX_SAVED = 20;
const MAX_BYTES = 2048; // SecureStore's limit for one value.
const schema = z.object({ city: z.string().max(60), venue: z.string().max(80) });
// Earlier versions stored only the last location, as a single object.
const listSchema = z.union([z.array(schema), schema.transform((location) => [location])]);

/** The grounds this account used on this device, latest first. Only districts still offered count. */
export async function loadSavedLocations(userId: string): Promise<SavedLocation[]> {
  const key = storageKey(userId);
  const stored = Platform.OS === 'web' ? globalThis.localStorage.getItem(key) : await SecureStore.getItemAsync(key);
  if (!stored) return [];
  try {
    return listSchema.parse(JSON.parse(stored))
      .filter(({ city, venue }) => (BANGLADESH_DISTRICTS as readonly string[]).includes(city) && venue);
  } catch {
    return []; // A bad entry only loses the suggestions, so it is not worth an error.
  }
}

/** Puts the location first in the saved list. Best effort: a failure here never blocks saving or publishing. */
export async function rememberLocation(userId: string, { city, venue }: SavedLocation): Promise<void> {
  const location = { city: city.trim(), venue: venue.trim() };
  if (!userId || location.city.length < 2 || location.venue.length < 2) return;
  try {
    const others = (await loadSavedLocations(userId)).filter((saved) => locationKey(saved) !== locationKey(location));
    const list = [location, ...others].slice(0, MAX_SAVED);
    while (list.length > 1 && new TextEncoder().encode(JSON.stringify(list)).length > MAX_BYTES) list.pop();
    const value = JSON.stringify(list);
    if (Platform.OS === 'web') globalThis.localStorage.setItem(storageKey(userId), value);
    else await SecureStore.setItemAsync(storageKey(userId), value);
  } catch {}
}
