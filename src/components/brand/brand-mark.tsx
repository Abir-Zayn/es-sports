import { Image } from 'expo-image';

const logo = require('../../../assets/images/splash/logo.png');
// The logo image is 720×369, transparent, so it sits on light and dark alike.
const RATIO = 720 / 369;

/** The ES Sports logo (helmet, ball, bat and stumps wordmark), `size` tall. */
export function BrandMark({ size = 120 }: { size?: number }) {
  return (
    <Image
      source={logo}
      contentFit="contain"
      accessible
      accessibilityRole="image"
      accessibilityLabel="ES Sports"
      style={{ width: size * RATIO, height: size }}
    />
  );
}
