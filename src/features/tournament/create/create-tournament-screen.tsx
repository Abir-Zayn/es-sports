import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, ErrorSnackbar, showSnackbar, StepHeader, Text } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { sizes, spacing, useTheme, useThemedStyles, type Palette } from '@/theme';

import { emptyDraft, validateDraft, type DraftErrors, type TournamentDraft } from './draft';
import { clearDraft, draftQueryKey, loadDraft, saveDraft } from './draft-storage';
import { tournamentErrorText } from '../data/tournament-errors';
import { addVenue, venuesKey } from '../data/venues-repository';
import { LeaveSetupDialog } from './leave-setup-dialog';
import { MatchFormatCard, RegistrationCard } from './match-format-card';
import { loadSavedLocations, rememberLocation, savedLocationsKey, type SavedLocation } from './saved-location';
import { TournamentFields } from './tournament-fields';
import { usePublishTournament } from './use-publish-tournament';
import { useDraftAutosave } from './use-draft-autosave';

/** The fields of step 1 that must be right before step 2. */
const DETAILS = ['name', 'startDate', 'endDate', 'city', 'venue'] as const;
const hasDetailsError = (errors: DraftErrors) => DETAILS.some((field) => errors[field]);

export function CreateTournamentScreen() {
  const { session } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const userId = session?.user.id ?? '';
  const query = useQuery({ queryKey: draftQueryKey(userId), queryFn: () => loadDraft(userId), enabled: Boolean(userId) });
  if (query.isPending) return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.link} accessibilityLabel="Loading tournament draft" /></View>;
  if (query.isError && query.data === undefined) return <View style={{ flex: 1, justifyContent: 'center', padding: spacing.xl, gap: spacing.lg }}>
    <Text variant="heading">Could not open your draft</Text><Text muted>Your saved setup has not been changed. Try loading it again.</Text>
    <Button label="Try again" onPress={() => { void query.refetch(); }} />
    <Button label="Go back" variant="secondary" onPress={() => router.canGoBack() ? router.back() : router.replace('/tournaments')} />
  </View>;
  return <TournamentForm key={userId} userId={userId} initial={query.data ?? emptyDraft} hadDraft={Boolean(query.data)} />;
}

/** `hadDraft`: a draft was stored when the form opened, so Discard restores it instead of deleting. */
function TournamentForm({ userId, initial, hadDraft }: { userId: string; initial: TournamentDraft; hadDraft: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const [draft, setDraft] = useState(initial);
  // Autosave refreshes the cached draft, which re-renders this form with new props; Discard needs the opening state.
  const [opening] = useState({ draft: initial, stored: hadDraft });
  const [edited, setEdited] = useState(false);
  const [errors, setErrors] = useState<DraftErrors>({});
  const [step, setStep] = useState<1 | 2>(1);
  const [leaving, setLeaving] = useState(false);
  const [pickingCover, setPickingCover] = useState(false);
  const savedLocations = useQuery({ queryKey: savedLocationsKey(userId), queryFn: () => loadSavedLocations(userId), enabled: Boolean(userId) });
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const saving = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const mutation = useMutation({ mutationFn: (value: TournamentDraft) => saveDraft(userId, value) });
  const autosave = useDraftAutosave(userId, draft, edited);
  const publisher = usePublishTournament(userId);
  // Autosave has already written edits, so discarding puts storage back to how this form found it.
  const discarding = useMutation({ mutationFn: async () => {
    await autosave.stop();
    const restored = opening.stored ? await saveDraft(userId, opening.draft) : (await clearDraft(userId), null);
    queryClient.setQueryData(draftQueryKey(userId), restored);
  } });
  const busy = mutation.isPending || publisher.isPending || discarding.isPending || pickingCover;
  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/tournaments');
  }
  function goBack() {
    if (saving.current || pickingCover) return;
    if (step === 2) setStep(1);
    else if (edited) setLeaving(true);
    else leave();
  }
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => { goBack(); return true; });
    return () => subscription.remove();
  });
  function change<K extends keyof TournamentDraft>(key: K, value: TournamentDraft[K]) {
    setEdited(true);
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    mutation.reset();
    publisher.reset();
  }
  /** Kept on this device for the next tournament. Never blocks or fails the save. */
  function keepLocation(value: SavedLocation) {
    void rememberLocation(userId, value).then(() => queryClient.invalidateQueries({ queryKey: savedLocationsKey(userId) }));
  }
  /** Saves the ground for every organizer. Never blocks the form. */
  function shareVenue({ city, venue }: SavedLocation, onError?: () => void) {
    void addVenue({ city: city.trim(), venue: venue.trim() }).then(() => queryClient.invalidateQueries({ queryKey: venuesKey }), onError ?? (() => undefined));
  }
  function next() {
    Keyboard.dismiss();
    const { name, startDate, endDate, city, venue } = validateDraft(draft);
    const problems = { name, startDate, endDate, city, venue };
    setErrors(problems);
    if (hasDetailsError(problems)) scroll.current?.scrollTo({ y: 0, animated: true });
    else setStep(2);
  }
  /** A draft may be incomplete: only publishing needs every field. */
  async function save() {
    if (saving.current || pickingCover) return;
    Keyboard.dismiss();
    saving.current = true;
    try {
      await autosave.stop();
      const stored = await mutation.mutateAsync(draft);
      if (!mounted.current) return;
      queryClient.setQueryData(draftQueryKey(userId), stored);
      keepLocation(stored);
      showSnackbar('Draft saved.');
      router.replace('/tournaments');
    } catch { autosave.resume(); }
    finally { saving.current = false; }
  }
  async function discard() {
    if (saving.current) return;
    saving.current = true;
    try {
      await discarding.mutateAsync();
      if (mounted.current) leave();
    } catch { autosave.resume(); }
    finally { saving.current = false; }
  }
  /** Publishes the draft, then opens the tournament, or its Teams screen when `then` is `teams`. */
  async function publish(then: 'tournament' | 'teams' = 'tournament') {
    if (saving.current || pickingCover) return;
    Keyboard.dismiss();
    const nextErrors = validateDraft(draft);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      if (hasDetailsError(nextErrors)) setStep(1); // E.g. the start date has passed since step 1.
      else scroll.current?.scrollToEnd({ animated: true });
      return;
    }
    saving.current = true;
    try {
      await autosave.stop();
      const id = await publisher.mutateAsync(draft);
      keepLocation(draft);
      shareVenue(draft); // Again, in case it was offline when the ground was added.
      if (!mounted.current) return;
      router.replace({ pathname: '/tournament/[id]', params: { id } });
      // Teams live on the server, so owner search and invites reach real players. Back returns to the tournament.
      if (then === 'teams') router.push({ pathname: '/tournament/add-teams', params: { tournamentId: id } });
    } catch { autosave.resume(); }
    finally { saving.current = false; }
  }
  return <KeyboardAvoidingView style={[styles.screen, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <Stack.Screen options={{ gestureEnabled: false }} />
    <StepHeader title="New tournament" step={step} total={2} onBack={goBack} backLabel={step === 1 ? 'Close tournament setup' : 'Back to details'} />
    {/* Keyed by step, so each step opens at its top. */}
    <ScrollView key={step} ref={scroll} style={styles.flex} contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
      <View style={styles.fields} pointerEvents={mutation.isPending ? 'none' : 'auto'}>
        {step === 1 ? <TournamentFields draft={draft} errors={errors} onChange={change} onBusyChange={setPickingCover}
          savedLocations={savedLocations.data ?? []}
          onAddVenue={(location) => {
            keepLocation(location);
            shareVenue(location, () => showSnackbar('Ground added here, but not shared with other organizers yet. Publishing will try again.'));
          }} /> : <>
          <MatchFormatCard draft={draft} errors={errors} onChange={change} />
          <RegistrationCard draft={draft} errors={errors} onChange={change} />
        </>}
      </View>
      <ErrorSnackbar message={mutation.isError ? 'Could not save your draft. Your entries are still here. Please try again.' : null} />
      <ErrorSnackbar message={autosave.failed ? 'Automatic saving failed. Your entries are still here; try saving again.' : null} />
      <ErrorSnackbar message={publisher.isError ? tournamentErrorText(publisher.error) : null} />
      {step === 2 ? <Button label="Publish and add teams" variant="ghost" disabled={busy} onPress={() => { void publish('teams'); }} /> : null}
    </ScrollView>
    <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.md }]}>
      <View style={styles.flex}><Button label="Save draft" variant="secondary" loading={mutation.isPending} disabled={busy} onPress={() => { void save(); }} /></View>
      <View style={styles.flex}>{step === 1 ? <Button label="Next" disabled={busy} onPress={next} />
        : <Button label="Publish" loading={publisher.isPending} disabled={busy} onPress={() => { void publish(); }} />}</View>
    </View>
    <LeaveSetupDialog visible={leaving} saving={mutation.isPending} saveFailed={mutation.isError} discarding={discarding.isPending} discardFailed={discarding.isError}
      hadDraft={opening.stored} onSave={() => { void save(); }} onKeepEditing={() => setLeaving(false)} onDiscard={() => { void discard(); }} />
  </KeyboardAvoidingView>;
}

const createStyles = (colors: Palette) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background }, flex: { flex: 1 },
  fields: { gap: spacing.lg },
  content: { paddingHorizontal: sizes.gutter, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.lg, maxWidth: 600, width: '100%', alignSelf: 'center' },
  footer: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingTop: spacing.md, maxWidth: 600, width: '100%', alignSelf: 'center' },
});
