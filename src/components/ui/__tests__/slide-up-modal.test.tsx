import { act, render, screen } from '@testing-library/react-native';
import { Animated, Platform, Text } from 'react-native';

import { pageAnimation, SWITCHED } from '@/lib/page-animation';
import { ThemeProvider } from '@/theme';

import { SlideUpModal } from '../slide-up-modal';

const sheet = (visible: boolean, text: string) => <ThemeProvider>
  <SlideUpModal visible={visible} onClose={jest.fn()}><Text>{text}</Text></SlideUpModal>
</ThemeProvider>;

describe('SlideUpModal on Android', () => {
  afterEach(() => jest.restoreAllMocks());

  it('holds the last content while it slides away, then unmounts', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const ends: ((result: { finished: boolean }) => void)[] = [];
    const timing = jest.spyOn(Animated, 'timing').mockImplementation(() => ({
      start: (end: (result: { finished: boolean }) => void) => { ends.push(end); }, stop: jest.fn(), reset: jest.fn(),
    }) as unknown as Animated.CompositeAnimation);
    const view = await render(sheet(false, 'Squad'));
    expect(screen.queryByText('Squad')).toBeNull();
    await view.rerender(sheet(true, 'Squad'));
    expect(screen.getByText('Squad')).toBeTruthy();
    await view.rerender(sheet(false, ''));
    expect(screen.getByText('Squad', { includeHiddenElements: true })).toBeTruthy();
    expect(timing.mock.calls.map(([, config]) => [config.toValue, config.useNativeDriver])).toEqual([[1, true], [0, true]]);
    await act(async () => ends.at(-1)?.({ finished: true }));
    expect(screen.queryByText('Squad', { includeHiddenElements: true })).toBeNull();
  });
});

describe('pageAnimation', () => {
  it('slides new pages, fades tab switches, and stays still when the phone asks for it', () => {
    expect(pageAnimation({ id: '1' }, false)).toBe('slide_from_right');
    expect(pageAnimation({ id: '1', ...SWITCHED }, false)).toBe('fade');
    expect(pageAnimation(undefined, true)).toBe('none');
  });
});
