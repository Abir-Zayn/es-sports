import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Stack, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';

import { WelcomeSplash } from '@/components/splash/welcome-splash';
import { AmbientBackground, SnackbarHost } from '@/components/ui';
import { accountState, isAccountActive, isSessionRevokedError } from '@/features/account';
import { AuthProvider, signOut, useAuth } from '@/features/auth';
import { PostAuthInvitePrompt } from '@/features/invitations';
import { ResumeLink } from '@/features/guest';
import { usePushNotifications } from '@/features/notifications';
import { PlacePrompt } from '@/features/profile/components/place-prompt';
import { ProfileProvider } from '@/features/profile/profile-provider';
import { useOutboxRecovery } from '@/features/scoring/use-outbox-recovery';
import { useTeamMembershipUpdates } from '@/features/team/data/use-team-membership-updates';
import { AutoOpenWhatsNew } from '@/features/whats-new';
import { I18nProvider, useLocaleHydrated, useTranslation } from '@/i18n';
import { watchAppFocus } from '@/lib/app-focus';
import { watchBackgroundUpdates } from '@/lib/background-updates';
import { pageAnimation } from '@/lib/page-animation';
import { queryClient } from '@/lib/query-client';
import { ThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

function AppShell() {
  const { session, isLoading } = useAuth();
  const account = useQuery(accountState(session?.user.id));
  const active = isAccountActive(session, account.data?.status, account.error);
  const activeUserId = active ? session?.user.id : undefined;
  const reactivationShown = useRef(false);
  const signingOutRevoked = useRef(false);
  const { t } = useTranslation();
  const localeHydrated = useLocaleHydrated();
  const appReady = !isLoading && localeHydrated && (!session || !account.isPending);
  const { colors, scheme } = useTheme();
  const reduceMotion = useReducedMotion();
  // Making something new rises from the bottom, where the create button is.
  const rise = { animation: reduceMotion ? 'none' : 'slide_from_bottom' } as const;
  const [splashDone, setSplashDone] = useState(false);
  // Signed-out visitors get the splash as a welcome page. Links (password reset, player claim) go straight through.
  const pathname = usePathname();
  const welcome = !session && (pathname === '/' || pathname === '/watch' || pathname === '/login');
  useOutboxRecovery(activeUserId);
  useTeamMembershipUpdates(activeUserId);
  usePushNotifications(activeUserId, !isLoading && active);
  useEffect(() => {
    if (!session) {
      reactivationShown.current = false;
      signingOutRevoked.current = false;
      return;
    }
    if (isSessionRevokedError(account.error) && !signingOutRevoked.current) {
      signingOutRevoked.current = true;
      void signOut();
      return;
    }
    if (localeHydrated && account.data?.reactivated && !reactivationShown.current) {
      reactivationShown.current = true;
      Alert.alert(t('account.reactivated'));
    }
  }, [session, account.error, account.data?.reactivated, localeHydrated, t]);
  useEffect(() => watchAppFocus(), []);
  useEffect(() => watchBackgroundUpdates(), []);

  // The animated splash starts on the same frame as the native one, so the native one can go.
  const hideNativeSplash = useCallback(() => SplashScreen.hide(), []);
  const endSplash = useCallback(() => setSplashDone(true), []);

  return (
    <ProfileProvider enabled={active}>
      <StatusBar style={!splashDone || scheme === 'dark' ? 'light' : 'dark'} />
      {/* Screen readers skip the page under the splash until it is gone. */}
      <View style={styles.root} importantForAccessibility={splashDone ? 'auto' : 'no-hide-descendants'}>
      <Stack
        screenLayout={({ route, children }) =>
          route.name === 'whats-new' ? children : <AmbientBackground>{children}</AmbientBackground>
        }
        screenOptions={({ route }) => ({
          headerShown: false, contentStyle: { backgroundColor: colors.background }, animation: pageAnimation(route.params, reduceMotion),
        })}
      >
          <Stack.Screen name="index" />
          <Stack.Screen name="terms" />
          <Stack.Screen name="privacy" />
          <Stack.Screen name="language" />
          <Stack.Screen name="claim/[token]" />
          <Stack.Screen name="open" />
          <Stack.Screen name="reset-password" />
          <Stack.Screen name="forgot-password" />
          <Stack.Protected guard={!session}>
            <Stack.Screen name="watch" />
            <Stack.Screen name="watch/[id]" />
            <Stack.Screen name="login" />
            <Stack.Screen name="sign-up" />
          </Stack.Protected>
          <Stack.Protected guard={!!session && !active}>
            <Stack.Screen name="account-recovery" />
          </Stack.Protected>
          <Stack.Protected guard={active}>
            <Stack.Screen name="(tabs)" options={{ animation: reduceMotion ? 'none' : 'fade' }} />
            <Stack.Screen name="search" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="manage-account" />
            <Stack.Screen name="profile/edit" />
            <Stack.Screen name="player/[id]" />
            <Stack.Screen name="scorer/[id]" />
            <Stack.Screen name="handover/[id]" />
            <Stack.Screen name="match/friendly/setup" options={rise} />
            <Stack.Screen name="match/test/setup" options={rise} />
            <Stack.Screen name="match/[id]/index" />
            <Stack.Screen name="match/[id]/info" />
            <Stack.Screen name="match/[id]/overs" />
            <Stack.Screen name="match/[id]/scorecard" />
            <Stack.Screen name="match/[id]/wagon" />
            <Stack.Screen name="team/[id]/index" />
            <Stack.Screen name="team/[id]/matches" />
            <Stack.Screen name="team/[id]/members" />
            <Stack.Screen name="team/[id]/squad" />
            <Stack.Screen name="team/[id]/manage" />
            <Stack.Screen name="team/manage" />
            <Stack.Screen name="team/create" options={rise} />
            <Stack.Screen name="teams" />
            <Stack.Screen name="tournament/create" options={rise} />
            <Stack.Screen name="tournament/add-teams" />
            <Stack.Screen name="tournament/edit" />
            <Stack.Screen name="tournament/squad" />
            <Stack.Screen name="tournament/schedule" />
            <Stack.Screen name="invitations" />
            <Stack.Screen name="notifications" />
            <Stack.Screen name="whats-new" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
            <Stack.Screen name="calendar" />
            <Stack.Screen name="leaderboards" />
            <Stack.Screen name="hall-of-fame" />
            <Stack.Screen name="grounds" />
            <Stack.Screen name="blogs" />
            <Stack.Screen name="tournament/[id]/index" />
            <Stack.Screen name="tournament/[id]/head-to-head" />
            <Stack.Screen name="tournament/[id]/matches" />
            <Stack.Screen name="tournament/[id]/stats" />
            <Stack.Screen name="tournament/[id]/table" />
            <Stack.Screen name="tournament/[id]/teams" />
          </Stack.Protected>
        </Stack>
      </View>
      {!splashDone && (
        <WelcomeSplash ready={appReady} waitForTap={welcome} onShown={hideNativeSplash} onDone={endSplash} />
      )}
      {splashDone && appReady && active ? (
        <PlacePrompt>
          <AutoOpenWhatsNew />
          <PostAuthInvitePrompt />
          <ResumeLink />
        </PlacePrompt>
      ) : null}
      <SnackbarHost />
    </ProfileProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider>
        <I18nProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <AppShell />
            </AuthProvider>
          </QueryClientProvider>
        </I18nProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
