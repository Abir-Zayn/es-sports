import { File } from 'expo-file-system';

import { TournamentError } from './tournament-errors';

/**
 * The bytes and content type of a picked image. React Native's fetch of a local file:// URI can answer with a
 * non-2xx status (0 on Android) even though the file is fine, so a local file is read directly when fetch says no.
 */
export async function readImage(uri: string): Promise<{ bytes: ArrayBuffer; type: string | null }> {
  try {
    const response = await fetch(uri);
    if (response.ok) return { bytes: await response.arrayBuffer(), type: response.headers?.get?.('content-type') ?? null };
  } catch {
    // Fall through to the direct read below.
  }
  if (uri.startsWith('file://')) {
    try {
      const file = new File(uri);
      if (file.exists) return { bytes: await file.arrayBuffer(), type: null };
    } catch {
      // Reported below.
    }
  }
  throw new TournamentError('Could not read the chosen image. Please pick it again.', null);
}
