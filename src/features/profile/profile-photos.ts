import { traceApi } from '@/lib/api-log';
import { gql, nodesOf } from '@/lib/graphql';

const PROFILE_PHOTOS = `query ProfilePhotos($ids: [UUID!]) {
  profilesCollection(filter: { id: { in: $ids } }, first: 200) { edges { node { id avatar_url } } }
}`;

type Photo = { id: string; avatar_url: string | null };

/** Profile photos by profile id. Profiles without a photo are left out, so callers fall back to initials. */
export async function fetchProfilePhotos(ids: string[]): Promise<Record<string, string>> {
  const data = await traceApi('profiles.photos', { count: ids.length }, () =>
    gql<{ profilesCollection: { edges: { node: Photo }[] } }>(PROFILE_PHOTOS, { ids }));
  return Object.fromEntries(nodesOf(data.profilesCollection).flatMap((row) => (row.avatar_url ? [[row.id, row.avatar_url]] : [])));
}
