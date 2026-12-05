import AsyncStorage from '@react-native-async-storage/async-storage';

/** Set once the first-run welcome has been seen or skipped. */
const KEY = 'tgc_shop_seen_welcome';

export async function hasSeenWelcome(): Promise<boolean> {
  try { return (await AsyncStorage.getItem(KEY)) === '1'; } catch { return true; } // never block the app on storage errors
}

export function markWelcomeSeen(): Promise<void> {
  return AsyncStorage.setItem(KEY, '1').catch(() => undefined);
}
