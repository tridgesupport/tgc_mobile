import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import { ensurePushPermission } from '@tgc/ui';
import { pushApi } from './api';

// Saved on the phone, so signing out can remove it even after a restart.
const TOKEN_KEY = 'tgc_push_token';

/** Tells the server this phone can ring. Calls still work while the chat is open if this fails. */
export async function registerPush() {
  if (Platform.OS !== 'android') return;
  try {
    await ensurePushPermission();
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    await pushApi.register({ token, platform: Platform.OS, app_version: Constants.expoConfig?.version });
  } catch { /* no Firebase setup, Expo Go, or offline: tried again at the next start */ }
}

export async function unregisterPush() {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) return;
    await pushApi.remove(token);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch { /* the token moves to the next account that registers it */ }
}
