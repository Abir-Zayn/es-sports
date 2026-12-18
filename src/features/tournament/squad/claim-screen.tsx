import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIconTile, Button, Card, ErrorSnackbar, Text } from '@/components/ui';
import { useAuth } from '@/features/auth';
import {
  claimPlayerInvite,
  playerInviteErrorText,
  previewPlayerInvite,
  savePendingInviteCode,
  type PlayerInvitePreview,
} from '@/features/invitations';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { claimGuestProfile, findClaim } from '../roster/squad-repository';
import { rosterErrorText, useMe } from '../roster/use-roster';

type LoadedClaim =
  | { source: 'server'; preview: PlayerInvitePreview }
  | { source: 'local'; playerName: string; role: string; teamName: string; tournamentName: string; claimed: boolean };

async function loadInvite(token: string): Promise<LoadedClaim | null> {
  if (!token) return null;
  if (token.startsWith('claim-')) {
    const local = await findClaim(token);
    if (local) return { source: 'local', ...local };
  }
  const preview = await previewPlayerInvite(token);
  if (preview) return { source: 'server', preview };
  const fallback = await findClaim(token);
  return fallback ? { source: 'local', ...fallback } : null;
}

/** Opened from a squad/match invite link or manual code entry: previews the invite and lets the player join. */
export function ClaimScreen() {
  const router = useRouter();
  const { token = '' } = useLocalSearchParams<{ token?: string }>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const me = useMe();
  const signedIn = Boolean(session?.user.id);

  const claim = useQuery({
    queryKey: ['squad-claim', token, signedIn],
    queryFn: () => loadInvite(token),
    enabled: Boolean(token),
  });

  const take = useMutation({
    mutationFn: async () => {
      if (claim.data?.source === 'local') {
        const res = await claimGuestProfile(token, me);
        return { teamName: res.teamName, source: 'local' as const };
      }
      const res = await claimPlayerInvite(token);
      return { teamName: res.teamName, source: 'server' as const };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['tournament-squad'] });
      void queryClient.invalidateQueries({ queryKey: ['invitations'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const goHome = () => router.replace(signedIn ? '/home' : '/login');
  const goAuth = async (path: '/login' | '/sign-up') => {
    await savePendingInviteCode(token);
    router.replace(path);
  };

  const data = claim.data;
  const errorText = take.isError
    ? data?.source === 'local'
      ? rosterErrorText(take.error)
      : playerInviteErrorText(take.error)
    : null;

  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.xl }]}>
      <View style={styles.header}>
        <AppIconTile
          icon={ChevronLeft}
          size={sizes.iconButton}
          borderRadius={radius.pill}
          accessibilityLabel={t('common.back')}
          onPress={() => (router.canGoBack() ? router.back() : goHome())}
        />
        <Text accessibilityRole="header" style={styles.title}>
          {t('playerInvites.claimTitle')}
        </Text>
      </View>
      <View style={styles.body}>
        {claim.isPending && token ? (
          <ActivityIndicator color={colors.link} accessibilityLabel={t('playerInvites.claimLoading')} />
        ) : claim.isError ? (
          <>
            <Text muted>{t('playerInvites.claimLoadError')}</Text>
            <Button label={t('common.retry')} variant="secondary" onPress={() => void claim.refetch()} />
          </>
        ) : !data ? (
          <>
            <Text muted>{t('playerInvites.claimNotFound')}</Text>
            <Button label={t('playerInvites.claimGoHome')} variant="secondary" onPress={goHome} />
          </>
        ) : data.source === 'local' ? (
          <>
            <Text style={styles.name}>{data.playerName}</Text>
            <Text muted>{`${data.role} for ${data.teamName} in ${data.tournamentName}`}</Text>
            {take.isSuccess ? (
              <Text accessibilityLiveRegion="polite" style={{ color: colors.link }}>
                {`Profile claimed. Matches for ${data.teamName} now count on your career.`}
              </Text>
            ) : data.claimed ? (
              <Text muted>This profile has already been claimed.</Text>
            ) : (
              <Text muted>If this is you, claim it to keep its matches and stats on your own profile.</Text>
            )}
            <ErrorSnackbar message={errorText} />
            {data.claimed || take.isSuccess ? (
              <Button label={t('playerInvites.claimGoHome')} variant="secondary" onPress={goHome} />
            ) : (
              <Button label="This is me, claim it" loading={take.isPending} disabled={!me.id} onPress={() => take.mutate()} />
            )}
          </>
        ) : (
          <ServerClaimBody
            preview={data.preview}
            signedIn={signedIn}
            claiming={take.isPending}
            claimedNow={take.isSuccess}
            errorText={errorText}
            onClaim={() => take.mutate()}
            onAuth={(path) => void goAuth(path)}
            onGoHome={goHome}
          />
        )}
      </View>
    </View>
  );
}

function ServerClaimBody({
  preview, signedIn, claiming, claimedNow, errorText, onClaim, onAuth, onGoHome,
}: {
  preview: PlayerInvitePreview;
  signedIn: boolean;
  claiming: boolean;
  claimedNow: boolean;
  errorText: string | null;
  onClaim: () => void;
  onAuth: (path: '/login' | '/sign-up') => void;
  onGoHome: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const expired = preview.status === 'expired' || preview.status === 'revoked';
  const usedByOther = preview.status === 'claimed' && !preview.claimedByMe;
  const done = claimedNow || preview.claimedByMe;

  return (
    <>
      <Card style={styles.card}>
        <Text style={styles.name}>{preview.guestName}</Text>
        <Text style={styles.invitedBy}>
          {t('playerInvites.claimInvitedBy', { inviter: preview.inviterName, team: preview.teamName })}
        </Text>
        <Text muted style={styles.context}>
          {t('playerInvites.claimContextLine', { role: preview.guestRole, context: preview.contextName })}
        </Text>
      </Card>
      {done ? (
        <Text accessibilityLiveRegion="polite" style={{ color: colors.link }}>
          {claimedNow
            ? t('playerInvites.claimSuccess', { team: preview.teamName })
            : t('playerInvites.claimAlreadyMine', { team: preview.teamName })}
        </Text>
      ) : expired ? (
        <Text muted>{t('playerInvites.claimExpired')}</Text>
      ) : usedByOther ? (
        <Text muted>{t('playerInvites.claimAlreadyUsed')}</Text>
      ) : !signedIn ? (
        <Text muted>{t('playerInvites.claimSignInPrompt')}</Text>
      ) : (
        <Text muted>{t('playerInvites.claimPrompt', { team: preview.teamName })}</Text>
      )}
      <ErrorSnackbar message={errorText} />
      {done || expired || usedByOther ? (
        <Button label={t('playerInvites.claimGoHome')} variant="secondary" onPress={onGoHome} />
      ) : !signedIn ? (
        <View style={styles.actions}>
          <Button label={t('playerInvites.claimSignInBtn')} onPress={() => onAuth('/login')} />
          <Button label={t('playerInvites.claimSignUpBtn')} variant="secondary" onPress={() => onAuth('/sign-up')} />
        </View>
      ) : (
        <Button label={t('playerInvites.claimAcceptBtn')} loading={claiming} onPress={onClaim} />
      )}
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
    title: { flex: 1, ...typography.headlineLg },
    body: { gap: spacing.md, paddingHorizontal: sizes.gutter, paddingTop: spacing.lg, maxWidth: dp(600), width: '100%', alignSelf: 'center' },
    card: { gap: spacing.xs },
    name: typography.displayMd,
    invitedBy: typography.headlineMd,
    context: typography.bodySm,
    actions: { gap: spacing.sm },
  });
