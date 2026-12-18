// The worklets runtime does not exist under Jest, so the ball moment renders at rest without moving.
const { View } = jest.requireActual('react-native');
const same = <T,>(value: T) => value;
const entrance = { duration: () => undefined };

module.exports = {
  __esModule: true,
  // Gesture-handler wraps its components with this; the stub returns them unanimated.
  default: { View, createAnimatedComponent: same },
  Easing: { linear: same },
  FadeInLeft: entrance,
  FadeInRight: entrance,
  Extrapolation: { CLAMP: 'clamp' },
  interpolate: () => 0,
  isSharedValue: () => false,
  useAnimatedStyle: (style: () => object) => style(),
  useReducedMotion: () => true,
  useSharedValue: (value: number) => ({ value, get: () => value, set: () => undefined }),
  withTiming: same,
  withSpring: same,
};
