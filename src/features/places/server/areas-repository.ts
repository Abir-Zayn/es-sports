import { traceApi } from '@/lib/api-log';
import { supabase } from '@/lib/supabase';

import type { Area } from '../types';

/** 8 divisions of at most 30 areas each. */
const MAX_AREAS = 240;

export async function fetchAreas(): Promise<Area[]> {
  const { data, error } = await traceApi('places.areas', {}, () =>
    supabase.from('areas').select('id, division, name').order('name').limit(MAX_AREAS));
  if (error) throw error;
  return data ?? [];
}
