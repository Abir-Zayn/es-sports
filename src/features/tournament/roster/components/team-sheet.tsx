import { Image } from 'expo-image';
import Camera from 'lucide-react-native/icons/camera';
import ImageIcon from 'lucide-react-native/icons/image';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button, InitialsAvatar, Text, TextField } from '@/components/ui';
import { dp, radius, sizes, spacing, useTheme, useThemedStyles, type Palette } from '@/theme';

import { suggestShortName } from '../permissions';
import type { RosterTeam, TeamPhotosInput } from '../types';
import { pickTeamImageAsset, type TeamPhotoKind } from './pick-team-image';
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

/** One sheet to create a team or edit one: name, short name, and profile and cover photos. */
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
  const [coverUri, setCoverUri] = useState(team.coverUrl ?? '');
  const [name, setName] = useState(team.name);
  const [short, setShort] = useState(team.short);
  const [shortEdited, setShortEdited] = useState(false);
  const [picking, setPicking] = useState<TeamPhotoKind | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [failedCoverUri, setFailedCoverUri] = useState('');
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; onPickingChange(false); };
  }, [onPickingChange]);

  const busy = saving || picking !== null;
  const renamed = name.trim() !== team.name;
  // A new team's empty name is not an error yet; the Create button just waits for it.
  const nameError = renamed && (name.trim().length < 2 || name.trim().length > 40) ? 'Team names are 2 to 40 characters.' : '';
  const changed = renamed || logoUri !== (team.logoUrl ?? '') || coverUri !== (team.coverUrl ?? '');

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

  async function pick(kind: TeamPhotoKind) {
    if (pending.current || saving) return;
    pending.current = true;
    setPicking(kind);
    onPickingChange(true);
    setPhotoError('');
    try {
      const nextUri = await pickTeamImageAsset(kind);
      if (!mounted.current || !nextUri) return;
      if (kind === 'profile') setLogoUri(nextUri);
      else { setFailedCoverUri(''); setCoverUri(nextUri); }
    } catch (cause) {
      if (mounted.current) setPhotoError(cause instanceof Error ? cause.message : 'Could not open your photos. Please try again.');
    } finally {
      pending.current = false;
      if (mounted.current) { setPicking(null); onPickingChange(false); }
    }
  }

  function clear(kind: TeamPhotoKind) {
    setPhotoError('');
    if (kind === 'profile') setLogoUri('');
    else setCoverUri('');
  }

  function handlePreviewPress(kind: TeamPhotoKind) {
    if (busy) return;
    const active = kind === 'profile' ? Boolean(logoUri) : Boolean(coverUri && coverUri !== failedCoverUri);
    if (!active) { void pick(kind); return; }
    Alert.alert(`Team ${kind === 'profile' ? 'profile photo' : 'cover photo'}`, 'Choose an action for this image', [
      { text: 'Change photo', onPress: () => { void pick(kind); } },
      { text: 'Remove', style: 'destructive', onPress: () => clear(kind) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  return (
    <>
      <View style={styles.artwork}>
        <Pressable accessibilityRole="button" accessibilityLabel={coverUri ? 'Change team cover photo' : 'Add team cover photo'}
          disabled={busy} onPress={() => handlePreviewPress('cover')} style={({ pressed }) => [styles.cover, pressed && styles.pressed]}>
          {coverUri && coverUri !== failedCoverUri ? (
            <Image source={{ uri: coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={`${team.name} cover preview`}
              onError={() => { setFailedCoverUri(coverUri); setPhotoError('This cover photo is unavailable. Choose another photo.'); }} />
          ) : (
            <View style={styles.coverEmpty}>
              <ImageIcon size={sizes.tabIcon} color={colors.link} strokeWidth={1.5} />
              <Text variant="caption" style={styles.coverHint}>Tap to add team cover photo</Text>
            </View>
          )}
          {picking === 'cover' ? <ActivityIndicator size="small" color={colors.link} style={styles.loader} /> : null}
        </Pressable>
        <View style={styles.profileWrap}>
          <Pressable accessibilityRole="button" accessibilityLabel={logoUri ? 'Change team profile photo' : 'Add team profile photo'}
            disabled={busy} onPress={() => handlePreviewPress('profile')} style={({ pressed }) => [styles.profileBtn, pressed && styles.pressed]}>
            <InitialsAvatar label={short} tone={team.tone} imageUri={logoUri || undefined} size={dp(76)} />
            {picking === 'profile' ? <ActivityIndicator size="small" color={colors.link} style={styles.loader} /> : null}
            <View style={styles.cameraBadge}><Camera size={dp(12)} color={colors.text} /></View>
          </Pressable>
        </View>
      </View>
      {isNew || canRename(team) ? (
        <TextField label="Team name" value={name} onChangeText={changeName} placeholder="e.g. Chattogram Strikers" maxLength={40} editable={!busy}
          autoCapitalize="words" autoFocus={isNew} error={nameError || undefined} />
      ) : null}
      <TextField label="Short name" value={short} onChangeText={changeShort} placeholder="Filled in from the team name" maxLength={4}
        autoCapitalize="characters" editable={isNew && !busy} />
      <Text variant="caption" muted>
        {isNew ? 'Tap a photo to add it. You can invite the team owner next; they bring in the players.' : 'Tap a photo to change or remove it. A replaced or removed photo is deleted for good.'}
      </Text>
      {shownError ? <Text accessibilityRole="alert" style={styles.error}>{shownError}</Text> : null}
      <Button label={isNew ? 'Create team' : 'Save team'} loading={saving} disabled={busy || !changed || Boolean(nameError) || (isNew && !short)}
        onPress={() => onSave({ ...(renamed ? { name: name.trim() } : {}), short, logoUri, coverUri, previousLogoUrl: team.logoUrl ?? null, previousCoverUrl: team.coverUrl ?? null })} />
    </>
  );
}

const createStyles = (colors: Palette) =>
  StyleSheet.create({
    artwork: { paddingBottom: dp(28) },
    cover: { width: '100%', aspectRatio: 1.88, backgroundColor: colors.primarySoft, borderRadius: radius.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
    coverEmpty: { alignItems: 'center', gap: spacing.xs },
    coverHint: { color: colors.link },
    profileWrap: { position: 'absolute', right: spacing.lg, bottom: 0, width: dp(84), height: dp(84), padding: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.surface },
    profileBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    cameraBadge: { position: 'absolute', right: 0, bottom: 0, width: dp(24), height: dp(24), borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
    loader: { position: 'absolute' },
    pressed: { transform: [{ scale: 0.95 }] },
    error: { color: colors.dangerSoftText },
  });
