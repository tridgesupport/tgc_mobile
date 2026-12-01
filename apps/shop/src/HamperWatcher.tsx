import { useEffect, useRef } from 'react';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useQuery } from '@tanstack/react-query';
import { showToast } from '@tgc/core';
import { readCallData } from '@tgc/ui';
import { hamperApi } from './api';
import { useAuth, useData } from './session';

// The finder gives up on a picture after 15 minutes, so a batch older than this will never report.
const GIVE_UP_MS = 20 * 60_000;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** While an AI hamper is being pictured, watches it from any screen and says when it is ready (like the website). */
export function HamperWatcher() {
  const { user, loading } = useAuth();
  const { pendingHamper, finishHamper } = useData();
  const pending = pendingHamper && pendingHamper.email === user?.email ? pendingHamper : null;
  const told = useRef('');
  const list = useQuery({
    queryKey: ['hampers', user?.email],
    queryFn: () => hamperApi.list(),
    enabled: !!pending,
    staleTime: 0,
    refetchInterval: pending ? 4000 : false,
    refetchIntervalInBackground: true,
  });

  useEffect(() => {
    (async () => {
      // Channel creation fails inside Expo Go; that must not stop the permission prompt.
      await Notifications.setNotificationChannelAsync('hampers', { name: 'Hampers', importance: Notifications.AndroidImportance.HIGH }).catch(() => {});
      await Notifications.requestPermissionsAsync();
    })().catch(() => {});
  }, []);

  // Opens the hamper, or the chat of a missed call, when its notification is tapped, including a tap that started the app.
  useEffect(() => {
    if (loading) return;
    const open = (r: Notifications.NotificationResponse) => {
      const href = r.notification.request.content.data?.href;
      Notifications.clearLastNotificationResponse();
      const call = readCallData(r.notification.request.content.data);
      if (call?.type === 'call_missed') router.push({ pathname: '/bespoke/chat', params: { id: call.rid, recipient: call.recipientId, name: call.from } });
      else if (typeof href === 'string') router.push(href as never);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) open(last);
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    return () => tapped.remove();
  }, [loading]);

  // A timer of its own, so it also runs out while every request is failing. The short minimum lets a batch
  // that finished while the app was closed be reported before it is given up on.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => finishHamper(null), Math.max(pending.at + GIVE_UP_MS - Date.now(), 15_000));
    return () => clearTimeout(timer);
  }, [pending, finishHamper]);

  useEffect(() => {
    if (!pending || told.current === pending.batchId) return;
    const batch = (list.data ?? []).filter(h => h.batchId === pending.batchId);
    if (!batch.length || batch.some(h => h.status === 'generating')) return;
    told.current = pending.batchId;
    const ready = batch.find(h => h.status === 'ready');
    const title = ready ? 'Your hamper is ready' : 'We could not finish your hamper';
    const body = ready ? 'Hand-picked from your search and pictured for you.' : 'Please try your search again in a little while.';
    const href = ready ? `/ai-hamper/${ready.id}` : '/ai-hampers';
    finishHamper({ id: `hamper-${pending.batchId}`, title, body, href });
    showToast(title);
    Notifications.scheduleNotificationAsync({ content: { title, body, data: { href } }, trigger: { channelId: 'hampers' } }).catch(() => {});
  }, [pending, list.data, finishHamper]);

  return null;
}
