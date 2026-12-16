import type { StreamPlatform, StreamUrlCheck } from '../types';

// Same rules as the database checks in supabase/migrations/20261209130000_tournament_streaming.sql.
const YOUTUBE = /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i;
const FACEBOOK = /^https:\/\/(www\.|m\.|web\.)?(facebook\.com|fb\.watch)\//i;
const FACEBOOK_GROUP = /facebook\.com\/groups(\/|$|\?|#)/i;
const MAX_LENGTH = 500;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/** Checks a link the owner typed. An empty field is valid and saves as no link. */
export function checkStreamUrl(platform: StreamPlatform, raw: string): StreamUrlCheck {
  const url = raw.trim();
  if (!url) return { ok: true, url: null };
  if (platform === 'facebook' && FACEBOOK_GROUP.test(url)) return { ok: false, error: 'facebookGroup' };
  const shape = platform === 'youtube' ? YOUTUBE : FACEBOOK;
  if (!shape.test(url) || /\s/.test(url) || url.length > MAX_LENGTH) {
    return { ok: false, error: platform === 'youtube' ? 'youtubeInvalid' : 'facebookInvalid' };
  }
  return { ok: true, url };
}

/** The 11-character video id of a YouTube watch, short, live or embed link; null for a channel link. */
export function youtubeVideoId(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  const host = parsed.hostname.replace(/^(www\.|m\.)/, '').toLowerCase();
  const parts = parsed.pathname.split('/').filter(Boolean);
  let id: string | null = null;
  if (host === 'youtu.be') id = parts[0] ?? null;
  else if (host === 'youtube.com') {
    if (parts[0] === 'watch') id = parsed.searchParams.get('v');
    else if (['live', 'embed', 'shorts'].includes(parts[0] ?? '')) id = parts[1] ?? null;
  }
  return id && VIDEO_ID.test(id) ? id : null;
}

export const youtubeEmbedUrl = (videoId: string) =>
  `https://www.youtube.com/embed/${videoId}?autoplay=1&playsinline=1&rel=0`;

export const facebookEmbedUrl = (url: string) =>
  `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=true`;

/** What the in-app player loads, or null when the link can only open outside the app (a YouTube channel link). */
export function embedUrl(platform: StreamPlatform, url: string): string | null {
  if (platform === 'facebook') return facebookEmbedUrl(url);
  const id = youtubeVideoId(url);
  return id ? youtubeEmbedUrl(id) : null;
}
