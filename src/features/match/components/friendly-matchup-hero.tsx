import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text, ToneSwatches } from '@/components/ui';
import { useTranslation } from '@/i18n';
import { resolveTone } from '@/lib/avatar-tone';
import { dp, radius, shadows, sizes, spacing, typography, useTheme, useThemedStyles, type Palette, type TeamTone } from '@/theme';

import type { FriendlySide, FriendlyTeamSquad } from '../types';
import { TeamImagePicker } from './team-image-picker';

type Props = {
  teamA: FriendlyTeamSquad;
  teamB: FriendlyTeamSquad;
  onImage: (side: FriendlySide, uri?: string, mimeType?: string) => void;
  /** The colour shown while the side has no photo. */
  onTone: (side: FriendlySide, tone: TeamTone) => void;
  onRename: (side: FriendlySide, name: string) => void;
  /** Opens the side's actions sheet. */
  onMore: (side: FriendlySide) => void;
  /** Why a side is not ready yet, shown under it. */
  errors?: Partial<Record<FriendlySide, string>>;
};

/**
 * The two sides as facing cards with VS on the seam. Each has its photo, its name and the way into its squad.
 * One surface and neutral text only, so the screen's accent stays on the primary action.
 */
export function FriendlyMatchupHero({ teamA, teamB, onImage, onTone, onRename, onMore, errors = {} }: Props) {
  const s = useThemedStyles(styles);
  const { t } = useTranslation();
  return <View style={s.faceoff}>
    <Side squad={teamA} label={t('friendly.teamA')} onImage={(uri, mime) => onImage('teamA', uri, mime)} onTone={(tone) => onTone('teamA', tone)}
      onRename={(name) => onRename('teamA', name)} onMore={() => onMore('teamA')} error={errors.teamA} />
    <View style={s.vs} pointerEvents="none"><Text style={s.vsText}>{t('friendly.hero.vs')}</Text></View>
    <Side squad={teamB} label={t('friendly.teamB')} onImage={(uri, mime) => onImage('teamB', uri, mime)} onTone={(tone) => onTone('teamB', tone)}
      onRename={(name) => onRename('teamB', name)} onMore={() => onMore('teamB')} error={errors.teamB} />
  </View>;
}

type SideProps = {
  squad: FriendlyTeamSquad; label: string;
  onImage: (uri?: string, mimeType?: string) => void; onTone: (tone: TeamTone) => void; onRename: (name: string) => void; onMore: () => void; error?: string;
};

function Side({ squad, label, onImage, onTone, onRename, onMore, error }: SideProps) {
  const s = useThemedStyles(styles);
  const { colors } = useTheme();
  const { t } = useTranslation();
  const action = t(squad.players.length === 0 ? 'friendly.hero.addPlayers' : 'friendly.hero.manageSquad');
  const count = t('friendly.hero.inSquad', { count: squad.players.length });
  const tone = resolveTone(squad.tone, squad.short);
  return <View style={s.card}>
    <View style={s.row}>
      <TeamImagePicker label={label} uri={squad.imageUri} tone={tone} size={dp(64)} onChange={onImage} />
      <View style={s.details}>
        <TextInput value={squad.name} onChangeText={onRename} maxLength={30} autoCapitalize="words" returnKeyType="done"
          placeholder={t('friendly.team.namePlaceholder', { label })} accessibilityLabel={t('friendly.team.namePlaceholder', { label })}
          placeholderTextColor={colors.textMuted} selectionColor={colors.primary} style={s.nameInput} />
        {error ? <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text> : null}
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${action}`} accessibilityValue={{ text: count }} onPress={onMore}
          style={({ pressed }) => [s.squad, pressed && s.pressed]}>
          <Text style={s.action}>{action}</Text>
          <Text muted style={s.count}>{count}</Text>
          <ChevronRight size={dp(18)} color={colors.textMuted} />
        </Pressable>
      </View>
    </View>
    {squad.imageUri ? null : <View style={s.swatches}>
      <ToneSwatches selected={tone} onSelect={onTone} accessibilityLabel={t('common.tone.label', { team: label })} />
    </View>}
  </View>;
}

const VS_SIZE = dp(40);

const styles = (c: Palette) => StyleSheet.create({
  faceoff: { gap: spacing.sm },
  card: {
    gap: spacing.xs, paddingHorizontal: sizes.cardPaddingTight, paddingVertical: spacing.lg,
    borderRadius: radius.lg, backgroundColor: c.surface, ...shadows.card,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  // Lines the first dot up with the photo's edge; each dot sits in a larger touch target.
  swatches: { marginLeft: -dp(5) },
  details: { flex: 1, minWidth: 0 },
  // No fill of its own: the card is the field's rounded box.
  nameInput: { ...typography.headlineLg, height: dp(48), lineHeight: undefined, color: c.text, paddingVertical: 0, paddingHorizontal: 0 },
  squad: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: dp(44) },
  pressed: { opacity: 0.6 },
  action: { ...typography.bodyMd, flex: 1 },
  count: typography.bodyMd,
  error: { ...typography.bodySm, color: c.danger },
  // Takes no height of its own: it sits centred over the gap and the edges of both cards.
  vs: {
    zIndex: 1, alignSelf: 'center', width: VS_SIZE, height: VS_SIZE, marginVertical: -(VS_SIZE + spacing.sm) / 2,
    alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: c.background,
  },
  vsText: { ...typography.labelSm, color: c.textMuted },
});
