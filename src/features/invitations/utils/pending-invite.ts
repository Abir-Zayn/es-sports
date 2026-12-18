import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { t } from '@/i18n';
import { joinLink } from '@/lib/share';

import { formatInviteCode, normalizeInviteCode } from '../server/player-invites';

const PENDING_INVITE_KEY = 'pending-player-invite-code-v1';
const PROMPT_SEEN_PREFIX = 'invite-code-prompt-seen-v1.';

async function readItem(key: string): Promise<string | null> {
  try {
    return Platform.OS === 'web' ? globalThis.localStorage.getItem(key) : await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function writeItem(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  } catch {
    // Non-fatal: manual code entry still works.
  }
}

async function deleteItem(key: string): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage.removeItem(key);
    else await SecureStore.deleteItemAsync(key);
  } catch {
    // Ignore storage cleanup errors.
  }
}

/** Saves an invite code opened before login/sign-up so the user lands back on the claim screen after auth. */
export async function savePendingInviteCode(code: string): Promise<void> {
  const clean = normalizeInviteCode(code);
  if (clean.length >= 4) await writeItem(PENDING_INVITE_KEY, clean);
}

/** Reads and clears the pending invite code, if any. */
export async function consumePendingInviteCode(): Promise<string | null> {
  const code = await readItem(PENDING_INVITE_KEY);
  if (code) await deleteItem(PENDING_INVITE_KEY);
  return code;
}

export async function hasSeenInvitePrompt(userId: string): Promise<boolean> {
  return (await readItem(`${PROMPT_SEEN_PREFIX}${userId}`)) === '1';
}

export async function markInvitePromptSeen(userId: string): Promise<void> {
  await writeItem(`${PROMPT_SEEN_PREFIX}${userId}`, '1');
}

/** Whether this account is brand-new (within 24 hours of sign-up), so the one-time code prompt is relevant. */
export function isBrandNewAccount(createdAt: string | undefined, now = Date.now()): boolean {
  if (!createdAt) return false;
  const createdMs = Date.parse(createdAt);
  if (Number.isNaN(createdMs)) return false;
  return now - createdMs <= 24 * 60 * 60 * 1000;
}

export function buildPlayerInviteMessage(a: {
  inviterName: string;
  teamName: string;
  contextName: string;
  code: string;
}): { message: string; url: string; subject: string; displayCode: string } {
  const clean = normalizeInviteCode(a.code);
  const url = joinLink(clean);
  const displayCode = formatInviteCode(clean);
  const inviter = a.inviterName.trim() || 'Your teammate';
  const message = t('playerInvites.shareMessage', {
    inviter,
    team: a.teamName.trim() || 'our team',
    context: a.contextName.trim() || 'ES Sports',
    link: url,
    code: displayCode,
  });
  const subject = t('playerInvites.emailSubject', { team: a.teamName.trim() || 'our team' });
  return { message, url, subject, displayCode };
}
