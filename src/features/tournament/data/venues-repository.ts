import { traceApi } from '@/lib/api-log';
import { supabase } from '@/lib/supabase';

import { BANGLADESH_DISTRICTS } from '../create/districts';
import type { SavedLocation } from '../create/saved-location';

export const venuesKey = ['venues'] as const;

/** Grounds any organizer has added, by name. `district` empty searches every district the picker offers. */
export async function fetchVenues(district: string, term: string, signal?: AbortSignal): Promise<SavedLocation[]> {
  let request = supabase.from('venues').select('district, name').in('district', district ? [district] : [...BANGLADESH_DISTRICTS]);
  // LIKE wildcards in the typed text match any one character instead.
  if (term) request = request.ilike('name', `%${term.replace(/[\\%_*]/g, '_')}%`);
  request = request.order('name').limit(50);
  const { data, error } = await traceApi('venues.search', { district, term }, () => signal ? request.abortSignal(signal) : request);
  if (error) throw error;
  return (data ?? []).map((row) => ({ city: row.district, venue: row.name }));
}

/** Shares a ground with every organizer. A repeat is fine. */
export async function addVenue({ city, venue }: SavedLocation): Promise<void> {
  const { error } = await traceApi('venues.add', { city, venue }, () => supabase.rpc('add_venue', { p_district: city, p_name: venue }));
  if (error) throw error;
}
