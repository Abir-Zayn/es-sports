import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { z } from 'zod';

import { BANGLADESH_DISTRICTS } from './districts';

export type SavedLocation = { city: string; venue: string };

export const savedLocationKey = (userId: string) => ['tournament-saved-location', userId] as const;
const storageKey = (userId: string) => `tournament-location-v1.${userId}`;
const schema = z.object({ city: z.string().max(60), venue: z.string().max(80) });

/** The last district and ground this account used on this device, or null. Only districts still offered count. */
export async function loadSavedLocation(userId: string): Promise<SavedLocation | null> {
  const key = storageKey(userId);
  const stored = Platform.OS === 'web' ? globalThis.localStorage.getItem(key) : await SecureStore.getItemAsync(key);
  if (!stored) return null;
  try {
    const location = schema.parse(JSON.parse(stored));
    return (BANGLADESH_DISTRICTS as readonly string[]).includes(location.city) && location.venue ? location : null;
  } catch {
    return null; // A bad entry only loses the suggestion, so it is not worth an error.
  }
}

/** Keeps the location for next time. Best effort: a failure here never blocks saving or publishing. */
export async function rememberLocation(userId: string, { city, venue }: SavedLocation): Promise<void> {
  const location = { city: city.trim(), venue: venue.trim() };
  if (!userId || location.city.length < 2 || location.venue.length < 2) return;
  const value = JSON.stringify(location);
  try {
    if (Platform.OS === 'web') globalThis.localStorage.setItem(storageKey(userId), value);
    else await SecureStore.setItemAsync(storageKey(userId), value);
  } catch {}
}
