import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';

import { accountState, isAccountActive } from '@/features/account';
import { useAuth } from '@/features/auth';

export default function Index() {
  const { session, isLoading } = useAuth();
  const account = useQuery({ ...accountState(session?.user.id), refetchOnMount: false });
  if (isLoading || (session && account.isPending)) return null;
  if (!session) return <Redirect href="/login" />;
  return <Redirect href={isAccountActive(session, account.data?.status, account.error) ? '/home' : '/account-recovery'} />;
}
