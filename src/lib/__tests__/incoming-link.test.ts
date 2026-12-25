import { redirectSystemPath } from '@/app/+native-intent';

import { linkTargetOf, savePendingLink, takePendingLink } from '../incoming-link';
import { openLink } from '../share';

const ID = 'a1b2c3d4-0000-4000-8000-000000000001';

it('accepts every link the app shares, from the website or the app scheme', () => {
  expect(linkTargetOf(openLink(`match/${ID}`))).toBe(`/match/${ID}`);
  expect(linkTargetOf(openLink(`scorer/${ID}`))).toBe(`/scorer/${ID}`);
  expect(linkTargetOf(openLink('invitations'))).toBe('/invitations');
  expect(linkTargetOf(`essports://match/${ID}?tried=1`)).toBe(`/match/${ID}`);
});

it('sends shared links through /open and leaves every other link alone', () => {
  expect(redirectSystemPath({ path: `essports://match/${ID}`, initial: true })).toBe(`/open?to=${encodeURIComponent(`/match/${ID}`)}`);
  for (const path of ['essports://reset-password#access_token=x', 'essports://claim/K7M9P2QR', 'essports://', '/', `https://evil.example/match/${ID}`, `essports://match/${ID}/../../settings`]) {
    expect(redirectSystemPath({ path, initial: false })).toBe(path);
  }
});

it('hands a kept link over once', () => {
  savePendingLink('/invitations');
  expect(takePendingLink()).toBe('/invitations');
  expect(takePendingLink()).toBeNull();
});
