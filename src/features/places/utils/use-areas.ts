import { useQuery } from '@tanstack/react-query';

import { fetchAreas } from '../server/areas-repository';

/** Every area of every division. The list rarely changes, so one read serves the whole session. */
export const useAreas = () => useQuery({ queryKey: ['areas'], queryFn: fetchAreas, staleTime: 60 * 60_000 });
