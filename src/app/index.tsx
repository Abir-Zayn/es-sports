import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';

import { accountState, isAccountActive } from '@/features/account';
import { useAuth } from '@/features/auth';

export default function Index() {
  const { session, isLoading } = useAuth();
  const account = useQuery({ ...accountState(session?.user.id), refetchOnMount: false });
  if (isLoading || (session && account.isPending)) return null;
  // Fans can follow scores without an account, so the login form is not the first thing they meet.
  if (!session) return <Redirect href="/watch" />;
  return <Redirect href={isAccountActive(session, account.data?.status, account.error) ? '/home' : '/account-recovery'} />;
}
