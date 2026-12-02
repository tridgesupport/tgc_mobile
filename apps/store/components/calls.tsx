// Push setup for bespoke calls: ringing, missed-call taps and this phone's push token.
import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { setBeforeLogout, storeApi } from '@tgc/core';
import { ensurePushPermission, readCallData, useCallLaunch } from '@tgc/ui';
import * as SecureStore from 'expo-secure-store';
import { cacheCallVendor } from './callVendor';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

// Saved on the phone, so signing out can remove it even after a restart.
const TOKEN_KEY = 'tgc_push_token';

/** Calls still work while the chat is open if this fails. */
async function registerPush(vendor: string) {
  if (Platform.OS !== 'android') return;
  try {
    await cacheCallVendor(vendor);
    await ensurePushPermission();
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await SecureStore.setItemAsync(TOKEN_KEY, JSON.stringify({ vendor, token }));
    await storeApi.registerPushToken(vendor, token, Platform.OS, Constants.expoConfig?.version);
  } catch { /* no Firebase setup, Expo Go, or offline: tried again at the next start */ }
}

setBeforeLogout(async () => {
  await cacheCallVendor(null).catch(() => {});
  const saved = await SecureStore.getItemAsync(TOKEN_KEY);
  if (!saved) return;
  const { vendor, token } = JSON.parse(saved) as { vendor: string; token: string };
  await storeApi.deletePushToken(vendor, token);
  await SecureStore.deleteItemAsync(TOKEN_KEY);
});

/** `vendor` is null until a vendor is signed in. */
export function useCalls(vendor: string | null) {
  useEffect(() => { if (vendor) void registerPush(vendor); }, [vendor]);

  useCallLaunch(!!vendor, d => router.push({
    pathname: '/bespoke/call',
    params: { callId: d.callId, name: d.from, rid: d.recipientId },
  }));

  // Opens the chat when a missed call is tapped, including a tap that started the app.
  useEffect(() => {
    if (!vendor || Platform.OS !== 'android') return;
    const open = (r: Notifications.NotificationResponse) => {
      const call = readCallData(r.notification.request.content.data);
      if (call?.type !== 'call_missed') return;
      Notifications.clearLastNotificationResponse();
      router.push({ pathname: '/bespoke/[rid]', params: { rid: call.recipientId } });
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    return () => tapped.remove();
  }, [vendor]);
}
