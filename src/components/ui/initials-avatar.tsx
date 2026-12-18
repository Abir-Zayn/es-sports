import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type ColorValue } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { resolveTone } from '@/lib/avatar-tone';
import { sizes, type AvatarTone, type TeamTone } from '@/theme';

import { GlossyFill } from './glossy-fill';

type Props = {
  /** Initials or short code. Never shown: it decides the colour when none was picked. */
  label: string;
  /** The picked colour. `neutral`, the default, means none was picked. */
  tone?: AvatarTone;
  /** An uploaded picture. Shown instead of the colour when present. */
  imageUri?: string | null;
  size?: number;
  /** `square` has softly rounded corners, e.g. for a tournament logo. */
  shape?: 'circle' | 'square';
  borderColor?: ColorValue;
  borderWidth?: number;
  /** For a standalone avatar. Otherwise it is hidden from screen readers and the parent's label is used. */
  accessibilityLabel?: string;
};

const SQUARE_RADIUS_RATIO = 0.3;
const COLOUR_FADE_MS = 240;

/** An avatar for a person, team or tournament: their picture, or a glossy colour when there is none or it fails to load. */
export function InitialsAvatar({
  label,
  tone = 'neutral',
  imageUri,
  size = sizes.avatar,
  shape = 'circle',
  borderColor,
  borderWidth = 0,
  accessibilityLabel,
}: Props) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const shownTone = resolveTone(tone, label);
  // The colour before the last change stays underneath while the new one fades in.
  const [fill, setFill] = useState<{ now: TeamTone; before: TeamTone | null }>({ now: shownTone, before: null });
  if (fill.now !== shownTone) setFill({ now: shownTone, before: fill.now });
  const borderRadius = shape === 'square' ? Math.round(size * SQUARE_RADIUS_RATIO) : size / 2;
  const labelled = accessibilityLabel !== undefined;
  return (
    <View
      accessible={labelled}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!labelled}
      importantForAccessibility={labelled ? 'yes' : 'no-hide-descendants'}
      style={{ width: size, height: size, borderRadius, borderColor, borderWidth, flexShrink: 0 }}
    >
      {/* Rounded on its own, so a transparent border does not leave flat edges. */}
      <View style={{ flex: 1, borderRadius: Math.max(0, borderRadius - borderWidth), overflow: 'hidden' }}>
        {imageUri && failedUri !== imageUri
          ? <Image source={{ uri: imageUri }} style={{ width: '100%', height: '100%' }} contentFit="cover" onError={() => setFailedUri(imageUri)} />
          : <>
            <GlossyFill tone={fill.before ?? fill.now} />
            {fill.before ? (
              <Animated.View key={fill.now} entering={FadeIn.duration(COLOUR_FADE_MS)} style={StyleSheet.absoluteFill}><GlossyFill tone={fill.now} /></Animated.View>
            ) : null}
          </>}
      </View>
    </View>
  );
}
