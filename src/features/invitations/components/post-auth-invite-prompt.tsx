import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { useAuth } from '@/features/auth';
import { Sheet } from '@/features/tournament/roster';
import { useTranslation } from '@/i18n';

import {
  consumePendingInviteCode,
  hasSeenInvitePrompt,
  isBrandNewAccount,
  markInvitePromptSeen,
} from '../utils/pending-invite';
import { EnterInviteCodeCard } from './enter-invite-code-card';

/**
 * Runs once an authenticated user's app shell is ready:
 * 1. If they opened an invite link before signing in, routes straight to `/claim/[code]`.
 * 2. Otherwise, for brand-new accounts (both Email and Google Sign-In), shows a one-time
 *    "Have an invite code?" prompt so invited players never miss entering their code.
 */
export function PostAuthInvitePrompt() {
  const router = useRouter();
  const { t } = useTranslation();
  const { session } = useAuth();
  const userId = session?.user.id;
  const createdAt = session?.user.created_at;
  const checkedFor = useRef<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!userId || checkedFor.current === userId) return;
    checkedFor.current = userId;
    let cancelled = false;
    void (async () => {
      const pending = await consumePendingInviteCode();
      if (cancelled) return;
      if (pending) {
        await markInvitePromptSeen(userId);
        router.push({ pathname: '/claim/[token]', params: { token: pending } });
        return;
      }
      if (!isBrandNewAccount(createdAt)) return;
      const seen = await hasSeenInvitePrompt(userId);
      if (!cancelled && !seen) setOpen(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, createdAt, router]);

  function dismiss() {
    setOpen(false);
    if (userId) void markInvitePromptSeen(userId);
  }

  function submitCode(code: string) {
    dismiss();
    router.push({ pathname: '/claim/[token]', params: { token: code } });
  }

  return (
    <Sheet visible={open} title={t('playerInvites.enterTitle')} onClose={dismiss}>
      <EnterInviteCodeCard compact onSubmitCode={submitCode} onSkip={dismiss} />
    </Sheet>
  );
}
