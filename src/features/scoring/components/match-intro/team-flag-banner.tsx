import { Image } from 'expo-image';
import Flag from 'lucide-react-native/icons/flag';
import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Text } from '@/components/ui';
import { resolveTone } from '@/lib/avatar-tone';
import { avatarGradients, dp, fontWeight, radius, sp } from '@/theme';
import type { TeamInfo } from '@/types/cricket';

type Props = {
  team: TeamInfo;
  side: 'left' | 'right';
};

/**
 * Team banner in the match-start graphic: displays the team's uploaded profile image when present,
 * or falls back to the team's glossy gradient colour with a default waving flag motif.
 */
export const TeamFlagBanner = memo(function TeamFlagBanner({ team, side }: Props) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const tone = resolveTone(team.tone, team.short || team.name);
  const [light, base, deep] = avatarGradients[tone];
  const showImage = Boolean(team.avatarUri && failedUri !== team.avatarUri);
  const skew = side === 'left' ? '6deg' : '-6deg';
  const rotate = side === 'left' ? '-3deg' : '3deg';

  return (
    <View
      style={[
        styles.outer,
        {
          borderColor: light,
          transform: [{ skewY: skew }, { rotate }],
        },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={team.name}
    >
      <View style={styles.inner}>
        {showImage ? (
          <>
            <Image
              source={{ uri: team.avatarUri! }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              onError={() => setFailedUri(team.avatarUri ?? null)}
              testID={`intro-team-image-${side}`}
            />
            {/* Subtle top-to-bottom sheen so photos integrate into the stadium lighting */}
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 140 96" preserveAspectRatio="none" pointerEvents="none">
              <Defs>
                <LinearGradient id={`photoSheen-${side}`} x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.22" />
                  <Stop offset="0.45" stopColor="#000000" stopOpacity="0" />
                  <Stop offset="1" stopColor="#000000" stopOpacity="0.35" />
                </LinearGradient>
              </Defs>
              <Rect width="140" height="96" fill={`url(#photoSheen-${side})`} />
            </Svg>
          </>
        ) : (
          <View style={StyleSheet.absoluteFill} testID={`intro-team-flag-${side}`}>
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 140 96" preserveAspectRatio="none" pointerEvents="none">
              <Defs>
                <LinearGradient id={`flagGrad-${side}-${tone}`} x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor={light} />
                  <Stop offset="0.52" stopColor={base} />
                  <Stop offset="1" stopColor={deep} />
                </LinearGradient>
                <LinearGradient id={`flagWave-${side}`} x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#000000" stopOpacity="0.25" />
                  <Stop offset="0.32" stopColor="#FFFFFF" stopOpacity="0.26" />
                  <Stop offset="0.65" stopColor="#000000" stopOpacity="0.2" />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0.16" />
                </LinearGradient>
              </Defs>
              {/* Team gradient base */}
              <Rect width="140" height="96" fill={`url(#flagGrad-${side}-${tone})`} />
              {/* Stylized waving tri-band flag stripes */}
              <Path d="M 0 28 Q 48 20 92 30 T 140 28 L 140 62 Q 92 68 48 58 T 0 62 Z" fill="#0B1220" opacity="0.22" />
              <Path d="M 0 62 Q 48 58 92 68 T 140 62 L 140 96 L 0 96 Z" fill="#FFFFFF" opacity="0.16" />
              {/* Fabric wave highlight/shadow illusion */}
              <Rect width="140" height="96" fill={`url(#flagWave-${side})`} />
            </Svg>
            <View style={styles.flagEmblem}>
              <Flag size={dp(22)} color="#FFFFFF" strokeWidth={2} />
              {team.short ? <Text style={styles.shortCode} numberOfLines={1}>{team.short.toUpperCase()}</Text> : null}
            </View>
          </View>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  outer: {
    flex: 1,
    aspectRatio: 1.42,
    maxWidth: dp(148),
    borderRadius: radius.sm,
    borderWidth: 1.5,
    padding: dp(2),
    backgroundColor: 'rgba(11, 22, 44, 0.85)',
  },
  inner: {
    flex: 1,
    borderRadius: Math.max(2, radius.sm - dp(2)),
    overflow: 'hidden',
    backgroundColor: '#0A1324',
  },
  flagEmblem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: dp(4),
  },
  shortCode: {
    color: '#FFFFFF',
    fontSize: sp(13),
    lineHeight: sp(16),
    fontWeight: fontWeight.heading,
    letterSpacing: 1.2,
  },
});
