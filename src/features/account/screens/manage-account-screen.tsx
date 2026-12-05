import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { Button, SettingsGroup, SettingsRow, Text, TextField } from '@/components/ui';
import { signOut, useAuth } from '@/features/auth';
import { useTranslation } from '@/i18n';

import { AccountPage } from '../components/account-page';
import { accountState, changeAccount, durations, type AccountAction, type Duration } from '../server/account';

export function ManageAccountScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { session } = useAuth();
  const state = useQuery(accountState(session?.user.id));
  const [duration, setDuration] = useState<Duration>(7);
  const [confirm, setConfirm] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const flight = useRef(false);

  async function submit(action: AccountAction) {
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError('');
    try {
      await changeAccount(action);
      const result = await signOut();
      if (!result.ok) {
        setError(result.message);
        await state.refetch();
      }
    } catch (cause) {
      setError(t(cause && typeof cause === 'object' && 'code' in cause && cause.code === 'EL002'
        ? 'account.deactivateGuard' : 'account.error'));
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }

  const impact = state.data;
  const teamId = impact?.ownedTeam;
  const tournamentId = impact?.ownedTournament;
  const matchId = impact?.liveMatch;
  const blocked = Boolean(impact?.participating || matchId);
  return (
    <AccountPage title={t('account.manage')} back>
      {!impact || state.isError ? (
        <>
          <Text accessibilityLiveRegion="polite">{t(state.isError ? 'account.checkError' : 'account.checking')}</Text>
          {state.isError ? <Button label={t('account.retry')} onPress={() => void state.refetch()} /> : null}
        </>
      ) : confirm ? (
        <>
          <Text variant="heading" accessibilityRole="header">{t('account.delete')}</Text>
          <Text>{t('account.deleteBody')}</Text>
          <Text>{t('account.squadWarning')}</Text>
          {teamId || tournamentId || matchId ? (
            <>
              {teamId ? <Text>{t('account.teamDuty')}</Text> : null}
              {tournamentId ? <Text>{t('account.tournamentDuty')}</Text> : null}
              {matchId ? <Text>{t('account.scorerDuty')}</Text> : null}
              <SettingsGroup>
                {teamId ? <SettingsRow label={t('account.openTeam')} onPress={() => router.push({ pathname: '/team/[id]/manage', params: { id: teamId } })} /> : null}
                {tournamentId ? <SettingsRow label={t('account.openTournament')} onPress={() => router.push({ pathname: '/tournament/[id]', params: { id: tournamentId } })} /> : null}
                {matchId ? <SettingsRow label={t('account.openHandover')} onPress={() => router.push({ pathname: '/handover/[id]', params: { id: matchId } })} /> : null}
              </SettingsGroup>
              <Text>{t('account.fallback')}</Text>
            </>
          ) : null}
          <TextField label={t('account.confirmLabel')} value={word} onChangeText={setWord} autoCapitalize="characters" autoCorrect={false} editable={!busy} />
          <Button variant="secondary" label={t('account.schedule')} disabled={word.trim() !== 'DELETE'} loading={busy} onPress={() => void submit({ type: 'delete', confirmation: word.trim() })} />
          <Button variant="ghost" label={t('account.back')} disabled={busy} onPress={() => { setConfirm(false); setWord(''); setError(''); }} />
        </>
      ) : (
        <>
          <Text variant="heading" accessibilityRole="header">{t('account.deactivate')}</Text>
          <Text muted>{t('account.recommended')}</Text>
          <Text>{t('account.deactivateBody')}</Text>
          <Text accessibilityRole="header">{t('account.duration')}</Text>
          <SettingsGroup>
            {durations.map((days) => (
              <SettingsRow key={days ?? 'login'} label={days === null ? t('account.untilLogin') : t('account.days', { days })}
                accessibilityRole="radio" accessibilityState={{ checked: days === duration, disabled: busy }} disabled={busy}
                value={days === duration ? '✓' : undefined} onPress={() => setDuration(days)} />
            ))}
          </SettingsGroup>
          {blocked ? <Text accessibilityLiveRegion="polite">{t('account.deactivateGuard')}</Text> : null}
          <Button label={t('account.deactivate')} disabled={blocked} loading={busy} onPress={() => void submit({ type: 'deactivate', days: duration })} />
          <SettingsGroup>
            <SettingsRow label={t('account.delete')} destructive disabled={busy} onPress={() => { setConfirm(true); setError(''); }} />
          </SettingsGroup>
        </>
      )}
      {error ? <Text accessibilityRole="alert">{error}</Text> : null}
    </AccountPage>
  );
}
