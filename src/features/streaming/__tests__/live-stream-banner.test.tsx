import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Linking } from 'react-native';

import { ThemeProvider } from '@/theme';

import { LiveStreamBanner } from '../components/live-stream-banner';
import type { TournamentStream } from '../types';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));

const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
const FB = 'https://www.facebook.com/esports.bd/videos/123';
const stream = (patch: Partial<TournamentStream>): TournamentStream => ({
  tournamentId: 't-1', youtubeUrl: YT, facebookUrl: FB, isLive: true, activeMatchId: null,
  overlayState: { color: 'blue', flashes: true, milestones: true, active_graphic: null, graphic_expires_at: null },
  updatedAt: '2026-12-09T00:00:00Z', ...patch,
});
const show = (value: TournamentStream | null) => render(<ThemeProvider><LiveStreamBanner stream={value} title="Stream Cup" /></ThemeProvider>);

it('renders nothing while the stream is not live', async () => {
  await show(stream({ isLive: false }));
  expect(screen.queryByText('LIVE')).toBeNull();
  await show(null);
  expect(screen.queryByText('LIVE')).toBeNull();
});

it('shows a button only for platforms that have a link', async () => {
  await show(stream({ facebookUrl: null }));
  expect(screen.getByLabelText('Watch live on YouTube')).toBeTruthy();
  expect(screen.queryByLabelText('Watch live on Facebook')).toBeNull();
});

it('shows both platforms when both links are saved', async () => {
  await show(stream({}));
  expect(screen.getByLabelText('Watch live on YouTube')).toBeTruthy();
  expect(screen.getByLabelText('Watch live on Facebook')).toBeTruthy();
});

it('plays YouTube in the app, with a way out to the YouTube app', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await show(stream({}));
  await fireEvent.press(screen.getByLabelText('Watch live on YouTube'));
  expect(screen.getByTestId('stream-webview').props.accessibilityHint)
    .toBe('https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1&playsinline=1&rel=0');
  await fireEvent.press(screen.getByText('Open in YouTube'));
  expect(open).toHaveBeenCalledWith(YT);
});

it('tries Facebook in the app and offers Open in Facebook', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await show(stream({}));
  await fireEvent.press(screen.getByLabelText('Watch live on Facebook'));
  expect(screen.getByTestId('stream-webview').props.accessibilityHint).toContain(encodeURIComponent(FB));
  expect(screen.getByText('Video not loading or asking to log in?')).toBeTruthy();
  await fireEvent.press(screen.getByText('Open in Facebook'));
  expect(open).toHaveBeenCalledWith(FB);
});

it('sends a YouTube channel link straight to the YouTube app', async () => {
  await show(stream({ youtubeUrl: 'https://www.youtube.com/@essports/live', facebookUrl: null }));
  await fireEvent.press(screen.getByLabelText('Watch live on YouTube'));
  expect(screen.queryByTestId('stream-webview')).toBeNull();
  expect(screen.getByText('This is a channel link, so it plays in the YouTube app.')).toBeTruthy();
});
