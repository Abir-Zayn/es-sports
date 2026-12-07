import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

/** Android Expo Go has no push native modules (removed in SDK 53): importing expo-notifications there throws. Push needs a development build. */
export const PUSH_UNAVAILABLE = Platform.OS === 'android' && isRunningInExpoGo();

/** expo-notifications, loaded on first use so Expo Go on Android never evaluates it. */
export const loadNotifications = () => require('expo-notifications') as typeof import('expo-notifications');
