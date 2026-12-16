import type { TranslationKey } from '@/i18n';

import type { StreamStatus, StreamUrlError, TournamentStream } from '../types';
import { checkStreamUrl } from './stream-urls';

export type StreamForm = { youtube: string; facebook: string; isLive: boolean };
export type StreamFormErrors = { youtube?: TranslationKey; facebook?: TranslationKey; live?: TranslationKey };
export type StreamFormResult =
  | { ok: true; draft: { youtubeUrl: string | null; facebookUrl: string | null; isLive: boolean } }
  | { ok: false; errors: StreamFormErrors };

const URL_ERRORS: Record<StreamUrlError, TranslationKey> = {
  facebookGroup: 'streaming.error.facebookGroup',
  youtubeInvalid: 'streaming.error.youtubeInvalid',
  facebookInvalid: 'streaming.error.facebookInvalid',
};

export const streamFormOf = (stream: TournamentStream | null | undefined): StreamForm => ({
  youtube: stream?.youtubeUrl ?? '', facebook: stream?.facebookUrl ?? '', isLive: stream?.isLive ?? false,
});

/** The same checks the server makes, so the owner sees the problem next to the field before saving. */
export function validateStreamForm(form: StreamForm): StreamFormResult {
  const youtube = checkStreamUrl('youtube', form.youtube);
  const facebook = checkStreamUrl('facebook', form.facebook);
  const errors: StreamFormErrors = {};
  if (!youtube.ok) errors.youtube = URL_ERRORS[youtube.error];
  if (!facebook.ok) errors.facebook = URL_ERRORS[facebook.error];
  if (youtube.ok && facebook.ok) {
    if (form.isLive && !youtube.url && !facebook.url) errors.live = 'streaming.error.liveNeedsUrl';
    else return { ok: true, draft: { youtubeUrl: youtube.url, facebookUrl: facebook.url, isLive: form.isLive } };
  }
  return { ok: false, errors };
}

export function streamStatus(stream: TournamentStream | null | undefined): StreamStatus {
  if (!stream || (!stream.youtubeUrl && !stream.facebookUrl)) return 'notSetUp';
  return stream.isLive ? 'live' : 'configured';
}

const code = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : null;
const text = (error: unknown) =>
  typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string' ? error.message : '';

/** The words for a failed streaming call, from the SQLSTATE the server raised. */
export function streamErrorKey(error: unknown): TranslationKey {
  switch (code(error)) {
    case '42501': return 'streaming.error.notAllowed';
    case 'ET014': return 'streaming.error.closed';
    case 'P0002': return 'streaming.error.notSetUp';
    case '22023':
      if (/group/i.test(text(error))) return 'streaming.error.facebookGroup';
      if (/youtube/i.test(text(error))) return 'streaming.error.youtubeInvalid';
      if (/facebook/i.test(text(error))) return 'streaming.error.facebookInvalid';
      return 'streaming.error.liveNeedsUrl';
    default: return 'common.networkError';
  }
}
