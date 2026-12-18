import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Share } from 'react-native';

import { ThemeProvider } from '@/theme';

import { EnterInviteCodeCard } from '../components/enter-invite-code-card';
import { InviteShareSheet } from '../components/invite-share-sheet';
import { formatInviteCode, normalizeInviteCode, playerInviteErrorText } from '../server/player-invites';
import { buildPlayerInviteMessage, isBrandNewAccount } from '../utils/pending-invite';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
  getStringAsync: jest.fn().mockResolvedValue(''),
}));

describe('player invite helpers', () => {
  it('normalises and formats 8-character invite codes', () => {
    expect(normalizeInviteCode('  k7m9-p2qr ')).toBe('K7M9P2QR');
    expect(formatInviteCode('k7m9p2qr')).toBe('K7M9-P2QR');
  });

  it('builds a pre-filled invite message with web join link and readable code', () => {
    const built = buildPlayerInviteMessage({
      inviterName: 'Karim',
      teamName: 'Dhaka Strikers',
      contextName: 'Mirpur Cup',
      code: 'K7M9P2QR',
    });
    expect(built.url).toBe('https://essportsbd.com/join?code=K7M9P2QR');
    expect(built.displayCode).toBe('K7M9-P2QR');
    expect(built.message).toContain('Karim invited you to join Dhaka Strikers in Mirpur Cup on ES Sports.');
    expect(built.message).toContain('https://essportsbd.com/join?code=K7M9P2QR');
    expect(built.message).toContain('K7M9-P2QR');
  });

  it('detects brand-new accounts within 24 hours', () => {
    const now = Date.parse('2026-12-19T12:00:00Z');
    expect(isBrandNewAccount('2026-12-19T11:30:00Z', now)).toBe(true);
    expect(isBrandNewAccount('2026-12-10T11:30:00Z', now)).toBe(false);
    expect(isBrandNewAccount(undefined, now)).toBe(false);
  });

  it('maps server error codes to plain-language messages', () => {
    expect(playerInviteErrorText({ code: 'P0002' })).toMatch(/not found/i);
    expect(playerInviteErrorText({ code: 'EI001' })).toMatch(/expired/i);
    expect(playerInviteErrorText({ code: 'EI004' })).toMatch(/already been used/i);
    expect(playerInviteErrorText({ code: 'EI005' })).toMatch(/own invite/i);
    expect(playerInviteErrorText({ code: 'ET002' })).toMatch(/another team/i);
  });
});

describe('InviteShareSheet', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('copies code and opens direct channels or native OS share sheet', async () => {
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);

    await render(
      <ThemeProvider>
        <InviteShareSheet
          invite={{
            code: 'K7M9P2QR',
            inviterName: 'Karim',
            guestName: 'Liton Roy',
            teamName: 'Dhaka Strikers',
            contextName: 'Mirpur',
          }}
          onClose={jest.fn()}
        />
      </ThemeProvider>,
    );

    expect(screen.getByText('K7M9-P2QR')).toBeTruthy();
    expect(screen.getByText('https://essportsbd.com/join?code=K7M9P2QR')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Copy code' }));
    await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalledWith('K7M9-P2QR'));

    await fireEvent.press(screen.getByRole('button', { name: 'WhatsApp' }));
    await waitFor(() => expect(openUrlSpy).toHaveBeenCalledWith(expect.stringContaining('https://wa.me/?text=')));

    await fireEvent.press(screen.getByRole('button', { name: 'Share via apps' }));
    await waitFor(() => expect(shareSpy).toHaveBeenCalledWith(expect.objectContaining({
      message: expect.stringContaining('https://essportsbd.com/join?code=K7M9P2QR'),
    })));

    shareSpy.mockRestore();
    openUrlSpy.mockRestore();
  });
});

describe('EnterInviteCodeCard', () => {
  it('extracts an invite code when pasting a full essportsbd.com join link', async () => {
    (Clipboard.getStringAsync as jest.Mock).mockResolvedValueOnce('https://essportsbd.com/join?code=K7M9P2QR');
    const onSubmit = jest.fn();

    await render(
      <ThemeProvider>
        <EnterInviteCodeCard onSubmitCode={onSubmit} />
      </ThemeProvider>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Paste' }));
    await waitFor(() => expect(screen.getByDisplayValue('K7M9-P2QR')).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(onSubmit).toHaveBeenCalledWith('K7M9P2QR');
  });
});
