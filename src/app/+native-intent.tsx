import { linkTargetOf } from '@/lib/incoming-link';

/**
 * Shared links ask for screens that need an account, which do not exist until the session is restored: opened
 * directly from a closed app, they would fall back to Home. They go through `/open`, which waits for it.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  const target = linkTargetOf(path);
  return target ? `/open?to=${encodeURIComponent(target)}` : path;
}
