import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/** Opens the photo library for a square team photo, returning a validated URI or null if cancelled. */
export async function pickTeamImageAsset(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.75,
    base64: Platform.OS === 'web',
  });
  if (result.canceled) return null;
  const asset = result.assets?.[0];
  if (!asset?.uri) throw new Error('No image was returned. Please choose another photo.');
  const limit = Platform.OS === 'web' ? 2_000_000 : 8_000_000;
  if ((asset.fileSize ?? 0) > limit) throw new Error(`Choose an image smaller than ${limit / 1_000_000} MB.`);
  const nextUri = Platform.OS === 'web' && asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
  if (Platform.OS === 'web' && !nextUri.startsWith('data:')) {
    throw new Error('This image could not be saved. Please choose another.');
  }
  return nextUri;
}
