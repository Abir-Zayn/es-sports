import { useQuery } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { accountState, isAccountActive } from '@/features/account';
import { useAuth } from '@/features/auth';
import { useTranslation } from '@/i18n';
import { linkTargetOf, savePendingLink } from '@/lib/incoming-link';
import { useTheme } from '@/theme';

import { usePublicScorecard } from '../utils/use-public-scorecard';

const MATCH = '/match/';

/**
 * Where a shared link enters the app. Waits for the saved session, then opens the screen. Signed out, a finished
 * match shows its public scorecard and anything else waits for a login, which continues to it.
 */
export function OpenLinkScreen() {
  const { to } = useLocalSearchParams<{ to?: string }>();
  const target = linkTargetOf(to ?? '');
  const { colors } = useTheme();
  const { t } = useTranslation();
  const { session, isLoading } = useAuth();
  const account = useQuery({ ...accountState(session?.user.id), refetchOnMount: false });
  const signedOut = !isLoading && !session;
  const matchId = target?.startsWith(MATCH) ? target.slice(MATCH.length) : '';
  const scorecard = usePublicScorecard(signedOut ? matchId : '');

  useEffect(() => {
    if (signedOut && target) savePendingLink(target);
  }, [signedOut, target]);

  if (!target) return <Redirect href="/" />;
  if (session && !account.isPending) {
    return <Redirect href={isAccountActive(session, account.data?.status, account.error) ? target : '/'} />;
  }
  if (signedOut && !matchId) return <Redirect href="/login" />;
  if (signedOut && scorecard.data) return <Redirect href={{ pathname: '/watch/[id]', params: { id: matchId } }} />;
  // Not finished, or not found: the public list has the live score.
  if (signedOut && scorecard.isError) return <Redirect href="/watch" />;
  return <View style={styles.wait}><ActivityIndicator accessibilityLabel={t('match.loadingMatch')} color={colors.textMuted} /></View>;
}

const styles = StyleSheet.create({ wait: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
