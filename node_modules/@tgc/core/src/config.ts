import { Platform } from 'react-native';

/** Vendor backend base URL. Emulator: 10.0.2.2 is the host machine. Phone/Expo Go: set EXPO_PUBLIC_STORE_API_URL to the LAN IP. */
export const STORE_API_URL: string =
  process.env.EXPO_PUBLIC_STORE_API_URL ?? (Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://localhost:8000');

/** Web portal, for the desktop-heavy admin tabs opened in an in-app browser. */
export const PORTAL_URL: string = process.env.EXPO_PUBLIC_PORTAL_URL ?? STORE_API_URL;
