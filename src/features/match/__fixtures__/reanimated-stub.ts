// The worklets runtime does not exist under Jest, so the ball moment renders at rest without moving.
// ES exports compile to the same CommonJS module (`__esModule`, `default` and named exports) that `require` returns.
const { View } = jest.requireActual('react-native');
const same = <T,>(value: T) => value;
const entrance = { duration: () => undefined };

// Gesture-handler wraps its components with this; the stub returns them unanimated.
export default { View, createAnimatedComponent: same };
export const Easing = { linear: same, out: same, cubic: same };
export const FadeIn = entrance;
export const FadeInLeft = entrance;
export const FadeInRight = entrance;
export const Extrapolation = { CLAMP: 'clamp' };
export const interpolate = () => 0;
export const isSharedValue = () => false;
export const useAnimatedStyle = (style: () => object) => style();
export const useReducedMotion = () => true;
export const useSharedValue = (value: number) => ({ value, get: () => value, set: () => undefined });
export const withTiming = same;
export const withSpring = same;
export const withSequence = (...steps: number[]) => steps.at(-1);
