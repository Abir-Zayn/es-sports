import { traceApi } from '@/lib/api-log';
import { supabase } from '@/lib/supabase';

/** Profile photos by profile id. Profiles without a photo are left out, so callers fall back to initials. */
export async function fetchProfilePhotos(ids: string[]): Promise<Record<string, string>> {
  const { data, error } = await traceApi('profiles.photos', { count: ids.length }, () =>
    supabase.from('profiles').select('id, avatar_url').in('id', ids));
  if (error) throw error;
  return Object.fromEntries((data ?? []).filter((row) => row.avatar_url).map((row) => [row.id, row.avatar_url as string]));
}
