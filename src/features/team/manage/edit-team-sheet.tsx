import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ErrorSnackbar, Text, TextField, ToneSwatches } from '@/components/ui';
import { PlaceFields, savedPlace } from '@/features/places';
import { Sheet } from '@/features/tournament/roster';
import { resolveTone } from '@/lib/avatar-tone';
import { spacing, useThemedStyles, type Palette } from '@/theme';

import { cleanShortName, teamProblem, type NewTeamInput } from '../data/team-rules';
import type { TeamRecord } from '../data/team-repository';

type Props = { team: TeamRecord | null; busy: boolean; error: string | null; onSave: (input: NewTeamInput) => void; onClose: () => void };

/** The owner's (or an admin's) edit of the team's name, short name, colour and place, checked before it is sent. */
export function EditTeamSheet({ team, busy, error, onSave, onClose }: Props) {
  return (
    <Sheet visible={team !== null} title="Edit team" onClose={onClose}>
      {team ? <EditBody key={team.id} team={team} busy={busy} error={error} onSave={onSave} /> : null}
    </Sheet>
  );
}

function EditBody({ team, busy, error, onSave }: Omit<Props, 'onClose' | 'team'> & { team: TeamRecord }) {
  const s = useThemedStyles(styles);
  const [input, setInput] = useState<NewTeamInput>({ name: team.name, shortName: team.shortName, tone: team.tone, place: savedPlace(team) });
  const [problem, setProblem] = useState<string | null>(null);
  const change = (patch: Partial<NewTeamInput>) => { setInput((current) => ({ ...current, ...patch })); setProblem(null); };
  const unchanged = input.name.trim() === team.name && input.shortName === team.shortName && input.tone === team.tone
    && input.place.area?.id === (team.areaId ?? undefined) && input.place.division === savedPlace(team).division;
  const save = () => {
    const found = teamProblem(input);
    setProblem(found);
    if (!found) onSave(input);
  };
  const shown = problem ?? error;
  return (
    <View style={s.body}>
      <TextField label="Team name" value={input.name} onChangeText={(name) => change({ name })} maxLength={40} autoCapitalize="words" />
      <TextField label="Short name" value={input.shortName} onChangeText={(value) => change({ shortName: cleanShortName(value) })}
        maxLength={4} autoCapitalize="characters" />
      <View style={s.group}>
        <Text variant="caption" muted>Team colour</Text>
        <ToneSwatches selected={resolveTone(input.tone, team.shortName)} onSelect={(tone) => change({ tone })} accessibilityLabel="Team colour" />
      </View>
      <PlaceFields value={input.place} onChange={(place) => change({ place })} />
      <ErrorSnackbar message={shown} />
      <Button label="Save changes" loading={busy} disabled={unchanged} onPress={save} />
    </View>
  );
}

const styles = (c: Palette) => StyleSheet.create({
  body: { gap: spacing.lg, paddingBottom: spacing.lg },
  group: { gap: spacing.sm },
  error: { color: c.dangerSoftText },
});
