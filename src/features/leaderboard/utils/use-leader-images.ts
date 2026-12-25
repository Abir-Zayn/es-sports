import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { fetchProfilePhotos } from '@/features/profile/profile-photos';
import type { StatLeader } from '@/types/cricket';

/** Player photos by id, or the team logos when given. A missing picture is not an error: the row shows initials. */
export function useLeaderImages(leaders: StatLeader[], logos: Record<string, string> | undefined) {
  const ids = logos ? [] : leaders.flatMap((leader) => (leader.id ? [leader.id] : []));
  const photos = useQuery({
    queryKey: ['profile-photos', ids], queryFn: () => fetchProfilePhotos(ids), enabled: ids.length > 0, staleTime: 5 * 60_000,
    placeholderData: keepPreviousData,
  });
  return logos ?? photos.data;
}
