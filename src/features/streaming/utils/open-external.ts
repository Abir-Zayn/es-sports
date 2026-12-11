import { Linking } from 'react-native';

/**
 * Opens a stream link outside the app. Android and iOS hand an https link to the YouTube or Facebook (Lite) app when
 * one is installed, else to the browser, so no canOpenURL check is needed. False when nothing could open it.
 */
export async function openExternal(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
