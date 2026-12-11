import { maskedOverlayUrl, overlayChannel, overlayUrl } from '../utils/overlay-url';
import { PRISM_APP_STORE_URL, PRISM_PLAY_URL, prismStoreUrl } from '../utils/prism-links';
import { checkStreamUrl, embedUrl, youtubeVideoId } from '../utils/stream-urls';

const ID = 'dQw4w9WgXcQ';

describe('youtube links', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://www.youtube.com/live/${ID}?si=abc`,
    `https://m.youtube.com/watch?v=${ID}&t=10`,
  ])('accepts %s and finds the video id', (url) => {
    expect(checkStreamUrl('youtube', url)).toEqual({ ok: true, url });
    expect(youtubeVideoId(url)).toBe(ID);
    expect(embedUrl('youtube', url)).toBe(`https://www.youtube.com/embed/${ID}?autoplay=1&playsinline=1&rel=0`);
  });

  it('accepts a channel live link but has no in-app embed for it', () => {
    const url = 'https://www.youtube.com/@essports/live';
    expect(checkStreamUrl('youtube', url).ok).toBe(true);
    expect(youtubeVideoId(url)).toBeNull();
    expect(embedUrl('youtube', url)).toBeNull();
  });

  it.each(['http://youtube.com/watch?v=abc', 'https://vimeo.com/123', 'youtube.com/watch?v=abc', 'https://youtube.com.evil.io/x'])(
    'rejects %s', (url) => {
      expect(checkStreamUrl('youtube', url)).toEqual({ ok: false, error: 'youtubeInvalid' });
    },
  );
});

describe('facebook links', () => {
  it.each([
    'https://www.facebook.com/esports.bd/videos/1234567890',
    'https://www.facebook.com/watch/?v=1234567890',
    'https://www.facebook.com/share/v/AbCdEf/',
    'https://fb.watch/abc123/',
    'https://www.facebook.com/esports.bd/live',
  ])('accepts %s', (url) => {
    expect(checkStreamUrl('facebook', url)).toEqual({ ok: true, url });
    expect(embedUrl('facebook', url)).toBe(
      `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=true`,
    );
  });

  it.each([
    'https://www.facebook.com/groups/12345/permalink/678',
    'https://m.facebook.com/groups/mycricketgroup',
    'https://www.facebook.com/GROUPS/abc',
  ])('rejects the group link %s', (url) => {
    expect(checkStreamUrl('facebook', url)).toEqual({ ok: false, error: 'facebookGroup' });
  });

  it.each(['http://facebook.com/x/videos/1', 'https://example.com/facebook.com/x', 'https://facebook.com/a b'])(
    'rejects %s', (url) => {
      expect(checkStreamUrl('facebook', url)).toEqual({ ok: false, error: 'facebookInvalid' });
    },
  );
});

it('treats an empty field as no link and trims spaces', () => {
  expect(checkStreamUrl('youtube', '   ')).toEqual({ ok: true, url: null });
  expect(checkStreamUrl('facebook', ' https://fb.watch/x/ ')).toEqual({ ok: true, url: 'https://fb.watch/x/' });
});

it('rejects a link longer than 500 characters', () => {
  expect(checkStreamUrl('youtube', `https://youtu.be/${'a'.repeat(500)}`).ok).toBe(false);
});

it('builds overlay links and the broadcast channel', () => {
  const token = 'a'.repeat(42) + 'bcdef9';
  expect(overlayUrl(token)).toBe(`https://essportsbd.com/overlay/${token}`);
  expect(maskedOverlayUrl(token)).toBe('https://essportsbd.com/overlay/aaaaaa…def9');
  expect(overlayChannel(token)).toBe(`overlay:${token}`);
});

it('sends iOS to the App Store and everything else to Google Play', () => {
  expect(prismStoreUrl('ios')).toBe(PRISM_APP_STORE_URL);
  expect(prismStoreUrl('android')).toBe(PRISM_PLAY_URL);
});
