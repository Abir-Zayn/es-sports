/* global jest */
// Placeholder public config so modules that read `@/lib/env` at import time load in tests. Tests mock the network.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://localhost:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'sb_publishable_test';

// Reanimated's worklets runtime does not exist under Jest, so any screen that imports an animation (the live match
// screen does, and team and search screens reach it) loads this stand-in. A test can still mock it its own way.
jest.mock('react-native-reanimated', () => require('./src/features/match/__fixtures__/reanimated-stub'));
// Same runtime, imported directly: under Jest there is only one thread, so the call runs where it is.
jest.mock('react-native-worklets', () => ({ scheduleOnRN: (run, ...args) => run(...args) }));

// WebView is native. Under Jest it is a plain View that carries the loaded URL, so tests can check what would play.
jest.mock('react-native-webview', () => {
  const { createElement } = require('react');
  const { View } = require('react-native');
  const WebView = ({ source }) => createElement(View, { testID: 'stream-webview', accessibilityHint: source?.uri });
  return { __esModule: true, WebView, default: WebView };
});
