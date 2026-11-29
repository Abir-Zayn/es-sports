import { Image } from 'expo-image';

import { useTheme } from '@/theme';

const onDark = require('../../../assets/images/splash/mark-light.png');
const onLight = require('../../../assets/images/splash/mark-ink.png');
// The mark image is 418×620.
const RATIO = 418 / 620;

/** The ES Sports mark (bat-stemmed ES, stumps and ball), `size` tall. White ink on dark, dark ink on light. */
export function BrandMark({ size = 120 }: { size?: number }) {
  const { scheme } = useTheme();
  return (
    <Image
      source={scheme === 'dark' ? onDark : onLight}
      contentFit="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel="ES Sports"
      style={{ width: size * RATIO, height: size }}
    />
  );
}
