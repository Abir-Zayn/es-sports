import { StyleSheet, View } from 'react-native';

import { InitialsAvatar, Text } from '@/components/ui';
import { initialsOf } from '@/lib/initials';

import type { HallCard } from '../awards';
import { CardArt, METALS } from './card-art';
import { CARD_TEXT_SCALE } from './card-scale';

/** The brand as printed on the card; not translated. */
const BRAND = 'ES-SPORTS';

type Props = {
  card: HallCard;
  /** The award title, printed faintly behind the photo. */
  title: string;
  /** Size unit: the card's width / 160. */
  u: number;
};

/** The revealed side: the figures top left, the brand top right, the photo or logo, and the name bottom right. */
export function CardFront({ card, title, u }: Props) {
  const { tier, name, subtitle, photo } = card;
  const m = METALS[tier];
  const ink = { color: m.ink };

  return (
    <View style={[StyleSheet.absoluteFill, { padding: 12 * u }]}>
      <CardArt tier={tier} watermark={title} />
      <View style={styles.top}>
        <View style={{ gap: 5 * u }}>
          {card.stats.map((s, i) => (
            <View key={s.label}>
              <Text maxFontSizeMultiplier={CARD_TEXT_SCALE} style={[styles.label, ink, { fontSize: 7.5 * u, lineHeight: 9 * u }]}>{s.label.toUpperCase()}</Text>
              <Text maxFontSizeMultiplier={CARD_TEXT_SCALE}
                style={[styles.value, ink, { fontSize: (i === 0 ? 20 : 15) * u, lineHeight: (i === 0 ? 22 : 17) * u }]}>{s.value}</Text>
            </View>
          ))}
        </View>
        <View style={styles.brand}>
          <Text maxFontSizeMultiplier={CARD_TEXT_SCALE} style={[styles.wordmark, ink, { fontSize: 12 * u, lineHeight: 14 * u }]}>{BRAND}</Text>
          <Text maxFontSizeMultiplier={CARD_TEXT_SCALE} style={[styles.label, ink, { fontSize: 7.5 * u, lineHeight: 10 * u }]}>{card.badge.toUpperCase()}</Text>
        </View>
      </View>
      <View style={[styles.photo, { right: 12 * u, top: 56 * u }]}>
        <InitialsAvatar label={initialsOf(name)} imageUri={photo ?? undefined} size={80 * u} tone="neutral" borderColor={m.deep} borderWidth={3 * u} />
      </View>
      <View style={[styles.bottom, { left: 12 * u, right: 12 * u, bottom: 12 * u }]}>
        <View style={[styles.banner, { backgroundColor: m.banner, paddingVertical: 4 * u, paddingHorizontal: 10 * u, borderRadius: 3 * u }]}>
          <Text maxFontSizeMultiplier={CARD_TEXT_SCALE} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}
            style={[styles.name, { color: m.bannerInk, fontSize: 13 * u, lineHeight: 16 * u }]}>{name.toUpperCase()}</Text>
        </View>
        {subtitle ? (
          <Text maxFontSizeMultiplier={CARD_TEXT_SCALE} numberOfLines={1}
            style={[styles.label, ink, { fontSize: 7.5 * u, lineHeight: 10 * u, marginTop: 3 * u }]}>{subtitle.toUpperCase()}</Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  label: { fontWeight: '700', letterSpacing: 0.8 },
  value: { fontWeight: '900', fontStyle: 'italic', fontVariant: ['tabular-nums'] },
  brand: { alignItems: 'flex-end' },
  wordmark: { fontWeight: '900', fontStyle: 'italic', letterSpacing: 0.5 },
  photo: { position: 'absolute' },
  bottom: { position: 'absolute', alignItems: 'flex-end' },
  banner: { maxWidth: '85%' },
  name: { fontWeight: '800', letterSpacing: 0.5, textAlign: 'right' },
});
