import { AccessibilityInfo } from 'react-native';

// Kept for the app's lifetime, so an animation can read it the moment it starts instead of waiting for the system.
let reduceMotion = false;
void AccessibilityInfo.isReduceMotionEnabled()?.then((on) => { reduceMotion = on; }, () => undefined);
AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => { reduceMotion = on; });

/** Whether the phone asks for no animation. Use in event handlers and effects; it does not re-render. */
export const prefersReducedMotion = () => reduceMotion;
