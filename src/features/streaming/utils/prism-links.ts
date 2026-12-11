import { Linking, Platform } from 'react-native';

export const PRISM_ANDROID_PACKAGE = 'com.prism.live';
export const PRISM_PLAY_URL = `https://play.google.com/store/apps/details?id=${PRISM_ANDROID_PACKAGE}`;
export const PRISM_APP_STORE_URL = 'https://apps.apple.com/app/prism-live-studio/id1319056339';

// shortcut: opens the store page, which shows "Open" when PRISM is installed. Launching PRISM directly needs its
// URL scheme and a manifest <queries> entry (a native change); add both if owners ask for one tap.
export const prismStoreUrl = (os: string = Platform.OS) => (os === 'ios' ? PRISM_APP_STORE_URL : PRISM_PLAY_URL);

/** Opens PRISM Live Studio's store page. False when the device could not open it. */
export async function openPrism(): Promise<boolean> {
  try {
    await Linking.openURL(prismStoreUrl());
    return true;
  } catch {
    return false;
  }
}
