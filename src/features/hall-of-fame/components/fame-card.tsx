import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Button, Text } from '@/components/ui';
import { useTranslation } from '@/i18n';

import type { HallCard } from '../awards';
import { METALS } from './card-art';
import { TrophyArt } from './card-emblem';
import { CardFace } from './card-face';
import { CardFront } from './card-front';
import { CARD_TEXT_SCALE } from './card-scale';

export const CARD_RATIO = 1.4;
const FLIP_MS = 600;
const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

type Props = {
  card: HallCard;
  /** "Player\nof the\nmonth" and the like. */
  title: string;
  width: number;
  /** The button under the revealed card, e.g. "View career". */
  openLabel: string;
  onOpen: () => void;
};

/** A trophy card that starts face down; a tap flips it to reveal the winner, a second tap opens their page. */
export function FameCard({ card, title, width, openLabel, onOpen }: Props) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withTiming(revealed ? 1 : 0, { duration: reduceMotion ? 0 : FLIP_MS, easing: Easing.out(Easing.cubic) });
  }, [revealed, reduceMotion, progress]);
  // Each side turns away at the halfway point; opacity covers Android, where backfaceVisibility is unreliable.
  const backStyle = useAnimatedStyle(() => ({
    opacity: progress.value < 0.5 ? 1 : 0, transform: [{ perspective: 1000 }, { rotateY: `${progress.value * 180}deg` }],
  }));
  const frontStyle = useAnimatedStyle(() => ({
    opacity: progress.value < 0.5 ? 0 : 1, transform: [{ perspective: 1000 }, { rotateY: `${progress.value * 180 - 180}deg` }],
  }));

  const { tier, badge } = card;
  const m = METALS[tier];
  const u = width / 160;
  const label = revealed
    ? `${badge}: ${[card.name, ...card.stats.map((stat) => `${stat.label} ${stat.value}`)].join(', ')}`
    : t('hallOfFame.hiddenA11y', { badge, title: title.replace(/\n/g, ' ') });
  const caption = { color: m.ink, fontSize: 7.5 * u, lineHeight: 10 * u };

  return (
    <View style={[styles.slot, { width }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityHint={t(revealed ? 'hallOfFame.openHint' : 'hallOfFame.revealHint')}
      onPress={() => (revealed ? onOpen() : setRevealed(true))}
      style={({ pressed }) => [styles.card, { width, height: width * CARD_RATIO, borderRadius: 12 * u }, pressed && styles.pressed]}>
      <Animated.View style={[styles.side, { borderRadius: 12 * u }, backStyle]}>
        <CardFace tier={tier} title={title} u={u}
          emblem={<View style={{ marginTop: 12 * u }}><TrophyArt tier={tier} size={56 * u} /></View>}
          footer={<Text maxFontSizeMultiplier={CARD_TEXT_SCALE} style={[styles.caption, caption]}>{`${badge} · ${t('hallOfFame.tapToReveal')}`.toUpperCase()}</Text>} />
      </Animated.View>
      {revealed ? (
        <Animated.View style={[styles.side, { borderRadius: 12 * u }, frontStyle]}>
          <CardFront card={card} title={title} u={u} />
        </Animated.View>
      ) : null}
    </Pressable>
    {/* The second tap on the card also opens the profile; the button makes that visible. */}
    {revealed ? <Button label={openLabel} variant="secondary" onPress={onOpen} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  slot: { gap: 12 },
  pressed: { opacity: 0.9 },
  card: { shadowColor: '#000000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  side: { ...FILL, overflow: 'hidden', backfaceVisibility: 'hidden' },
  caption: { fontWeight: '700', letterSpacing: 0.8 },
});
