import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Button, Text } from '@/components/ui';
import { signOut, useAuth } from '@/features/auth';
import { useTranslation } from '@/i18n';

import { AccountPage } from '../components/account-page';
import { accountState, changeAccount, isAccountActive, isSessionRevokedError } from '../server/account';

export function AccountRecoveryScreen() {
  const { session } = useAuth();
  const state = useQuery({ ...accountState(session?.user.id), refetchOnMount: false });
  const { t } = useTranslation();
  const [busy, setBusy] = useState<'restore' | 'logout' | null>(null);
  const [error, setError] = useState('');
  const flight = useRef(false);
  const signingOutRevoked = useRef(false);
  const remaining = state.data?.remainingDays ?? 0;
  const revoked = isSessionRevokedError(state.error);

  useEffect(() => {
    if (!session) {
      signingOutRevoked.current = false;
      return;
    }
    if (revoked && !signingOutRevoked.current) {
      signingOutRevoked.current = true;
      void signOut();
    }
  }, [session, revoked]);

  async function submit(action: 'restore' | 'logout') {
    if (flight.current) return;
    flight.current = true;
    setBusy(action);
    setError('');
    try {
      if (action === 'restore') {
        await changeAccount({ type: 'restore' });
        await state.refetch();
      } else {
        const result = await signOut();
        if (!result.ok) setError(result.message);
      }
    } catch {
      setError(t('account.error'));
      await state.refetch();
    } finally {
      flight.current = false;
      setBusy(null);
    }
  }

  if (!session) return <Redirect href="/login" />;
  if (isAccountActive(session, state.data?.status, state.error)) return <Redirect href="/home" />;
  const pending = state.data?.status === 'pending_deletion' && !state.isError;
  return (
    <AccountPage title={t(pending ? 'account.recovery' : 'account.manage')}>
      {pending ? (
        <>
          <Text>{remaining > 0 ? t('account.remaining', { days: remaining }) : t('account.expired')}</Text>
          {remaining > 0 ? (
            <>
              <Text muted>{t('account.restoreNote')}</Text>
              <Button label={t('account.restore')} loading={busy === 'restore'} disabled={busy === 'logout'} onPress={() => void submit('restore')} />
            </>
          ) : null}
        </>
      ) : (
        <>
          <Text accessibilityLiveRegion="polite">{t(state.isError && !revoked ? 'account.checkError' : 'account.checking')}</Text>
          {state.isError && !revoked ? <Button label={t('account.retry')} onPress={() => void state.refetch()} /> : null}
        </>
      )}
      <Button label={t('profile.logOut')} variant="secondary" loading={busy === 'logout'} disabled={busy === 'restore'} onPress={() => void submit('logout')} />
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    </AccountPage>
  );
}
