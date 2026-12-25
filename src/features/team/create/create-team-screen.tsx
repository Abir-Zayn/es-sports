import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppIconTile, Button, ErrorSnackbar, Text, TextField, ToneSwatches } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { localEventId } from '@/features/scoring/local-id';
import { NO_PLACE, PlaceFields } from '@/features/places';
import { resolveTone } from '@/lib/avatar-tone';
import { dp, radius, sizes, spacing, typography, useThemedStyles, type Palette } from '@/theme';

import { TeamLogoPicker } from '../components/team-logo-picker';
import { teamErrorText } from '../data/team-errors';
import { setTeamLogo } from '../data/team-lifecycle';
import { createTeam, myTeamsKey } from '../data/team-repository';
import { cleanShortName, suggestShortName, teamProblem, type NewTeamInput } from '../data/team-rules';

/** Names a new team. The signed-in person becomes its owner and invites the rest through invitations. */
export function CreateTeamScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const styles = useThemedStyles(createStyles);
  const { session } = useAuth();
  const userId = session?.user.id ?? '';
  // One id per visit: a retry after a lost reply returns the team the first call made.
  const [teamId] = useState(localEventId);
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [shortEdited, setShortEdited] = useState(false);
  const [tone, setTone] = useState(() => resolveTone('neutral', teamId));
  const [place, setPlace] = useState(NO_PLACE);
  const [problem, setProblem] = useState<string | null>(null);
  const [logoUri, setLogoUri] = useState<string | null>(null);
  const [logoError, setLogoError] = useState('');
  const input: NewTeamInput = { name, shortName, tone, place };
  const mutation = useMutation({
    mutationFn: async () => {
      await createTeam(teamId, input);
      // The team exists even if its picture fails; it can be added again from the member screen.
      if (logoUri) await setTeamLogo(teamId, logoUri, null).catch(() => undefined);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: myTeamsKey(userId) });
      // A new team is a draft: straight to inviting its players.
      router.replace({ pathname: '/team/[id]/manage', params: { id: teamId } });
    },
  });
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  function submit() {
    const found = teamProblem(input) ?? (place.area ? null : 'Choose the team’s division and area.');
    setProblem(found);
    if (!found && userId) mutation.mutate();
  }
  function changeName(value: string) {
    setName(value);
    if (!shortEdited) setShortName(suggestShortName(value));
    setProblem(null);
  }
  function changeShortName(value: string) {
    setShortEdited(true);
    setShortName(cleanShortName(value));
    setProblem(null);
  }
  const shown = problem ?? (mutation.isError ? teamErrorText(mutation.error) : null);
  return (
    <KeyboardAvoidingView style={[styles.screen, { paddingTop: insets.top }]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.header}>
        <AppIconTile icon={ChevronLeft} size={sizes.iconButton} borderRadius={radius.pill} accessibilityLabel="Back" onPress={goBack} />
        <Text accessibilityRole="header" style={styles.title}>Create team</Text>
      </View>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]} keyboardShouldPersistTaps="handled">
        <TeamLogoPicker uri={logoUri} shortName={shortName} tone={tone} onPick={setLogoUri} onError={setLogoError} />
        {logoUri ? null : <View style={styles.swatches}><ToneSwatches selected={tone} onSelect={setTone} accessibilityLabel="Team colour" /></View>}
        <ErrorSnackbar message={logoError} />
        <TextField label="Team name" value={name} onChangeText={changeName} placeholder="e.g. Chattogram Strikers" maxLength={40} autoCapitalize="words" />
        <TextField label="Short name" value={shortName} onChangeText={changeShortName} placeholder="e.g. CS" maxLength={4} autoCapitalize="characters" />
        <PlaceFields value={place} onChange={(next) => { setPlace(next); setProblem(null); }} />
        <Text variant="caption" muted>The team ranks on this place’s leaderboards, wherever its players are from.</Text>
        <ErrorSnackbar message={shown} />
        <Button label="Create team" loading={mutation.isPending} disabled={!userId} onPress={submit} />
        <Text variant="caption" muted>You become the owner. Invite at least 3 players next; once they accept, register the team (4 to 16 players).</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: Palette) => StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: sizes.gutter, paddingVertical: spacing.md },
  title: typography.headlineLg,
  content: { paddingHorizontal: sizes.gutter, gap: spacing.lg, maxWidth: dp(600), width: '100%', alignSelf: 'center' },
  swatches: { alignItems: 'center', marginVertical: -spacing.sm },
  error: { color: colors.dangerSoftText },
});
