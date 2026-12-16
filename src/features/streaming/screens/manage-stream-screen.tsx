import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, showSnackbar, Text } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { ScreenHeader } from '@/features/profile/components/screen-header';
import { fetchTournament, fetchTournamentStaff, tournamentKey } from '@/features/tournament/data/tournament-repository';
import { useTranslation } from '@/i18n';
import { dp, radius, sizes, spacing, typography, useTheme, useThemedStyles, type Palette } from '@/theme';

import { OverlayLinkCard } from '../components/overlay-link-card';
import { PrismSetupGuide } from '../components/prism-setup-guide';
import { StreamFormCard } from '../components/stream-form-card';
import { StreamStatusBadge } from '../components/stream-status-badge';
import { rotateOverlayToken, saveStream, streamAdminKey, streamKey, type StreamDraft } from '../server/stream-repository';
import { useTournamentStreamAdmin } from '../server/use-tournament-stream';
import type { TournamentStreamAdmin } from '../types';
import { streamErrorKey, streamFormOf } from '../utils/stream-form';

/** Owner only: the live links viewers watch, the Go live switch, the PRISM overlay link and the setup guide. */
export function ManageStreamScreen({ tournamentId }: { tournamentId: string }) {
  const { session } = useAuth();
  const { colors } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const tournament = useQuery({ queryKey: tournamentKey(tournamentId), queryFn: () => fetchTournament(tournamentId) });
  const staff = useQuery({ queryKey: [...tournamentKey(tournamentId), 'staff'], queryFn: () => fetchTournamentStaff(tournamentId) });
  const isOwner = staff.data?.some((m) => m.user.id === session?.user.id && m.role === 'owner') ?? false;
  const closed = Boolean(tournament.data?.closedAt);
  const admin = useTournamentStreamAdmin(tournamentId, null, isOwner && !closed);
  const leave = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/tournament/[id]', params: { id: tournamentId } }));

  if (tournament.isPending || staff.isPending || (isOwner && !closed && admin.isPending)) {
    return <View style={centered}><ActivityIndicator color={colors.link} accessibilityLabel={t('common.loading')} /></View>;
  }
  const blocked = tournament.isError || staff.isError || admin.isError ? t(streamErrorKey(tournament.error ?? staff.error ?? admin.error))
    : !tournament.data ? t('streaming.error.notSetUp')
    : closed ? t('streaming.error.closed')
    : !isOwner ? t('streaming.error.notAllowed') : null;
  if (blocked) return <StreamBlocked message={blocked} onBack={leave} />;
  return <ManageStreamView tournamentId={tournamentId} admin={admin.data ?? null} />;
}

const centered = { flex: 1, alignItems: 'center', justifyContent: 'center' } as const;

export function StreamBlocked({ message, onBack }: { message: string; onBack: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg }}>
      <Text variant="heading">{t('streaming.readOnly.title')}</Text>
      <Text muted>{message}</Text>
      <Button label={t('common.goBack')} variant="secondary" onPress={onBack} />
    </View>
  );
}

type ViewProps = { tournamentId: string; admin: TournamentStreamAdmin | null };

export function ManageStreamView({ tournamentId, admin }: ViewProps) {
  const styles = useThemedStyles(createStyles);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const client = useQueryClient();
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: streamAdminKey(tournamentId, null) }),
    client.invalidateQueries({ queryKey: streamKey(tournamentId) }),
  ]);
  const save = useMutation({
    mutationFn: (draft: StreamDraft) => saveStream(tournamentId, draft),
    onSuccess: () => { showSnackbar(t('streaming.form.saved')); void refresh(); },
    onError: (error) => showSnackbar(t(streamErrorKey(error))),
  });
  const rotate = useMutation({
    mutationFn: () => rotateOverlayToken(tournamentId),
    onSuccess: () => { showSnackbar(t('streaming.overlay.rotated')); void refresh(); },
    onError: (error) => showSnackbar(t(streamErrorKey(error))),
  });
  const confirmRotate = () => Alert.alert(t('streaming.overlay.rotate'), t('streaming.overlay.rotateDetail'), [
    { text: t('common.cancel'), style: 'cancel' },
    { text: t('streaming.overlay.rotate'), style: 'destructive', onPress: () => rotate.mutate() },
  ]);
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScreenHeader title={t('streaming.manage.title')} trailing={<StreamStatusBadge stream={admin} />} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]} keyboardShouldPersistTaps="handled">
        <Text muted>{t('streaming.manage.subtitle')}</Text>
        <StreamFormCard initial={streamFormOf(admin)} saving={save.isPending} onSave={(draft) => save.mutate(draft)} />
        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>{t('streaming.overlay.section')}</Text>
          <Text variant="caption" muted>{t('streaming.overlay.detail')}</Text>
          <OverlayLinkCard token={admin?.overlayToken ?? null} emptyText={t('streaming.overlay.saveFirst')}
            onRotate={confirmRotate} rotating={rotate.isPending} />
        </View>
        <PrismSetupGuide />
      </ScrollView>
    </View>
  );
}

const createStyles = (c: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: c.background },
  content: { paddingHorizontal: sizes.gutter, paddingTop: spacing.md, gap: spacing.lg, maxWidth: dp(600), width: '100%', alignSelf: 'center' },
  card: { gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: c.surface },
  heading: { ...typography.labelUppercase, color: c.textMuted },
});
