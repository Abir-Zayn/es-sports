import { useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

/** Profile photos for the players who have an account; guests have none and keep their initials. */
export async function fetchPlayerPhotos(profileIds: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(profileIds)];
  if (unique.length === 0) return {};
  const { data, error } = await supabase.from('profiles').select('id, avatar_url').in('id', unique);
  if (error) throw error;
  return Object.fromEntries((data ?? []).flatMap((row) => (row.avatar_url ? [[row.id, row.avatar_url]] : [])));
}

/** Cached for the session: a photo does not change mid-match, and a failed read just leaves initials. */
export function usePlayerPhotos(profileIds: string[]) {
  const ids = [...new Set(profileIds)].sort();
  return useQuery({ queryKey: ['scoring', 'player-photos', ...ids], queryFn: () => fetchPlayerPhotos(ids), enabled: ids.length > 0, staleTime: Infinity });
}
