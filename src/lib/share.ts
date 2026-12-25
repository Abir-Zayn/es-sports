import * as Linking from 'expo-linking';
import { Share } from 'react-native';

/** Public web origin for shareable links that work in WhatsApp, Messenger, Instagram, Discord, Telegram and Email. */
export const WEB_ORIGIN = 'https://essportsbd.com';

export type DirectShareChannel = 'whatsapp' | 'telegram' | 'email';

/**
 * A link to a screen of the app. The page at this address opens the app, or offers the download when it is not
 * installed. Messaging apps do not make `essports://` links tappable. The website has a page for each kind of path
 * and `linkTargetOf` accepts it here, so a new kind needs both.
 */
export function openLink(path: `match/${string}` | `scorer/${string}` | 'invitations'): string {
  return `${WEB_ORIGIN}/${path}`;
}

/** Shareable HTTPS invite URL that opens the web download/join landing page on essportsbd.com. */
export function joinLink(code: string): string {
  return `${WEB_ORIGIN}/join?code=${encodeURIComponent(code)}`;
}

/** Opens the system share sheet, listing installed communication apps (WhatsApp, Messenger, Instagram, Discord, Telegram, Email, SMS). */
export async function shareText(message: string, title?: string): Promise<boolean> {
  try {
    await Share.share(title ? { message, title } : { message });
    return true;
  } catch {
    return false;
  }
}

/**
 * Opens a specific messaging/email app with a pre-filled invite message.
 * Falls back to the system share sheet when the target app is not installed or declines the URL.
 */
export async function openChannelShare(
  channel: DirectShareChannel,
  payload: { message: string; url: string; subject: string },
): Promise<boolean> {
  const target =
    channel === 'whatsapp'
      ? `https://wa.me/?text=${encodeURIComponent(payload.message)}`
      : channel === 'telegram'
        ? `https://t.me/share/url?url=${encodeURIComponent(payload.url)}&text=${encodeURIComponent(payload.message)}`
        : `mailto:?subject=${encodeURIComponent(payload.subject)}&body=${encodeURIComponent(payload.message)}`;
  try {
    await Linking.openURL(target);
    return true;
  } catch {
    return shareText(payload.message, payload.subject);
  }
}
