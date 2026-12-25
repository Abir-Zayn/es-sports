import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '@/theme';

import { WelcomeSplash } from '../welcome-splash';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }) }));
jest.mock('@/i18n', () => ({ ...jest.requireActual('@/i18n'), useLocaleHydrated: () => true }));

const onDone = jest.fn();
const splash = (ready: boolean, waitForTap: boolean) => (
  <ThemeProvider><WelcomeSplash ready={ready} waitForTap={waitForTap} onDone={onDone} onShown={jest.fn()} /></ThemeProvider>
);
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

describe('WelcomeSplash', () => {
  beforeEach(() => { jest.useFakeTimers(); onDone.mockClear(); });
  afterEach(() => jest.useRealTimers());

  it('closes by itself for a signed-in user, but not before it has been seen', async () => {
    await render(splash(true, false));
    expect(screen.queryByRole('button')).toBeNull();
    await wait(1000);
    expect(onDone).not.toHaveBeenCalled();
    await wait(1000);
    await wait(10);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('stays for a signed-out visitor until Continue is tapped', async () => {
    await render(splash(true, true));
    await wait(10000);
    expect(onDone).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await wait(10);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('offers no button and does not close while the app is still loading', async () => {
    await render(splash(false, true));
    await wait(10000);
    expect(screen.queryByRole('button')).toBeNull();
    expect(onDone).not.toHaveBeenCalled();
  });
});
