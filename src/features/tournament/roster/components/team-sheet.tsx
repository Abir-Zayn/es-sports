import Camera from 'lucide-react-native/icons/camera';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button, ErrorSnackbar, InitialsAvatar, Text, TextField, ToneSwatches } from '@/components/ui';
import { localEventId } from '@/features/scoring/local-id';
import { resolveTone } from '@/lib/avatar-tone';
import { dp, radius, spacing, useTheme, useThemedStyles, type Palette } from '@/theme';

import { suggestShortName } from '../permissions';
import type { RosterTeam, TeamPhotosInput } from '../types';
import { pickTeamImageAsset } from './pick-team-image';
import { Sheet } from './sheet';

/** What the sheet saves. `name` is set only when it is new or changed; `short` matters only for a new team. */
export type TeamSheetValues = TeamPhotosInput & { short: string };

type Props = {
  /** The team to edit, 'new' to create one, or null when closed. */
  team: RosterTeam | 'new' | null;
  saving: boolean; error: string | null; onSave: (values: TeamSheetValues) => void; onClose: () => void;
};

const BLANK: RosterTeam = { id: 'new', name: '', short: '', owner: null, players: [] };

// A team with an owner is renamed only by that owner; staff rename teams nobody owns.
const canRename = (team: RosterTeam) => Boolean(team.ownedByMe) || team.owner?.status !== 'accepted';

/** One sheet to create a team or edit one: name, short name, and its photo or colour. */
export function TeamSheet({ team, saving, error, onSave, onClose }: Props) {
  const [picking, setPicking] = useState(false);
  const isNew = team === 'new';
  return (
    <Sheet visible={team !== null} title={isNew ? 'Create team' : 'Edit team'} onClose={() => { if (!saving && !picking) onClose(); }}>
      {/* Mounted only while open, so every opening starts from the team as it is. */}
      {team ? <TeamForm key={isNew ? 'new' : team.id} team={isNew ? BLANK : team} isNew={isNew} saving={saving} error={error} onPickingChange={setPicking} onSave={onSave} /> : null}
    </Sheet>
  );
}

type FormProps = {
  team: RosterTeam; isNew: boolean; saving: boolean; error: string | null;
  onPickingChange: (picking: boolean) => void; onSave: (values: TeamSheetValues) => void;
};

function TeamForm({ team, isNew, saving, error, onPickingChange, onSave }: FormProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const [logoUri, setLogoUri] = useState(team.logoUrl ?? '');
  // A new team starts on a colour of its own; an older one without a colour keeps the one it is shown with.
  const [firstTone] = useState(() => resolveTone(team.tone ?? 'neutral', isNew ? localEventId() : team.short));
  const [tone, setTone] = useState(firstTone);
  const [name, setName] = useState(team.name);
  const [short, setShort] = useState(team.short);
  const [shortEdited, setShortEdited] = useState(false);
  const [picking, setPicking] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; onPickingChange(false); };
  }, [onPickingChange]);

  const busy = saving || picking;
  const renamed = name.trim() !== team.name;
  // A new team's empty name is not an error yet; the Create button just waits for it.
  const nameError = renamed && (name.trim().length < 2 || name.trim().length > 40) ? 'Team names are 2 to 40 characters.' : '';
  const recoloured = tone !== firstTone;
  const changed = renamed || recoloured || logoUri !== (team.logoUrl ?? '');

  function changeName(value: string) {
    setName(value);
    // The short name follows the name until it is edited by hand.
    if (isNew && !shortEdited) setShort(suggestShortName(value));
  }

  function changeShort(value: string) {
    setShortEdited(true);
    setShort(value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4));
  }
  const shownError = photoError || error;

  async function pick() {
    if (pending.current || saving) return;
    pending.current = true;
    setPicking(true);
    onPickingChange(true);
    setPhotoError('');
    try {
      const nextUri = await pickTeamImageAsset();
      if (mounted.current && nextUri) setLogoUri(nextUri);
    } catch (cause) {
      if (mounted.current) setPhotoError(cause instanceof Error ? cause.message : 'Could not open your photos. Please try again.');
    } finally {
      pending.current = false;
      if (mounted.current) { setPicking(false); onPickingChange(false); }
    }
  }

  function pressPhoto() {
    if (busy) return;
    if (!logoUri) { void pick(); return; }
    Alert.alert('Team profile photo', 'Choose an action for this image', [
      { text: 'Change photo', onPress: () => { void pick(); } },
      { text: 'Remove', style: 'destructive', onPress: () => { setPhotoError(''); setLogoUri(''); } },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <>
      <View style={styles.artwork}>
        <Pressable accessibilityRole="button" accessibilityLabel={logoUri ? 'Change team profile photo' : 'Add team profile photo'}
          disabled={busy} onPress={pressPhoto} style={({ pressed }) => [styles.profileBtn, pressed && styles.pressed]}>
          <InitialsAvatar label={short} tone={tone} imageUri={logoUri} size={dp(76)} />
          {picking ? <ActivityIndicator size="small" color={colors.link} style={styles.loader} /> : null}
          <View style={styles.cameraBadge}><Camera size={dp(12)} color={colors.text} /></View>
        </Pressable>
        {logoUri ? null : <ToneSwatches selected={tone} onSelect={setTone} disabled={busy} accessibilityLabel="Team colour" />}
      </View>
      {isNew || canRename(team) ? (
        <TextField label="Team name" value={name} onChangeText={changeName} placeholder="e.g. Chattogram Strikers" maxLength={40} editable={!busy}
          autoCapitalize="words" autoFocus={isNew} error={nameError || undefined} />
      ) : null}
      <TextField label="Short name" value={short} onChangeText={changeShort} placeholder="Filled in from the team name" maxLength={4}
        autoCapitalize="characters" editable={isNew && !busy} />
      <Text variant="caption" muted>
        {isNew ? 'Add a photo or pick a colour. You can invite the team owner next; they bring in the players.' : 'Tap the photo to change or remove it. A replaced or removed photo is deleted for good.'}
      </Text>
      <ErrorSnackbar message={shownError} />
      <Button label={isNew ? 'Create team' : 'Save team'} loading={saving} disabled={busy || !changed || Boolean(nameError) || (isNew && !short)}
        onPress={() => onSave({ ...(renamed ? { name: name.trim() } : {}), ...(isNew || recoloured ? { tone } : {}), short, logoUri, previousLogoUrl: team.logoUrl ?? null })} />
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    artwork: { alignItems: 'center', gap: spacing.xs },
    profileBtn: { padding: spacing.xs, alignItems: 'center', justifyContent: 'center' },
    cameraBadge: { position: 'absolute', right: 0, bottom: 0, width: dp(24), height: dp(24), borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
    loader: { position: 'absolute' },
    pressed: { transform: [{ scale: 0.95 }] },
  });
