import React, { useEffect } from 'react';
import { Stack, router, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppState } from 'react-native';
import { useFonts } from 'expo-font';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond';
import { Jost_400Regular, Jost_500Medium } from '@expo-google-fonts/jost';
import { colors, headerLook, ToastHost, useCallLaunch, CallSetupPrompt, LockGuard } from '@tgc/ui';
import { SessionProvider, useAuth } from '../src/session';
import { LIVE } from '../src/api';
import { HamperWatcher } from '../src/HamperWatcher';
import { hasSeenWelcome } from '../src/welcome';

SplashScreen.preventAutoHideAsync();
// No timed refreshes while the app is in the background: each request wakes the database.
AppState.addEventListener('change', s => focusManager.setFocused(s === 'active'));
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 2 } } });

function Shell() {
  const { loading, user } = useAuth();
  const pathname = usePathname();
  useEffect(() => { if (!loading) SplashScreen.hideAsync(); }, [loading]);
  // First run: show the welcome tour once, but only when the app opened on Home (never over a deep link such as unwrap or magic).
  useEffect(() => {
    if (loading || pathname !== '/') return;
    let live = true;
    hasSeenWelcome().then(seen => { if (live && !seen) router.push('/welcome'); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once when loading finishes, not on every navigation
  }, [loading]);
  useCallLaunch(!loading, d => router.push({
    pathname: '/bespoke/call',
    params: { callId: d.callId, name: d.from, rid: d.rid, recipient: d.recipientId },
  }));
  if (loading) return null;
  return (
    <>
    {LIVE && user ? <CallSetupPrompt /> : null}
    <Stack screenOptions={{ ...headerLook, contentStyle: { backgroundColor: colors.cream } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ title: 'Sign in', presentation: 'modal' }} />
      <Stack.Screen name="auth/magic" options={{ title: 'Sign in' }} />
      <Stack.Screen name="reset-password" options={{ title: 'Reset password' }} />
      <Stack.Screen name="brief" options={{ title: 'Send a brief' }} />
      <Stack.Screen name="welcome" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      <Stack.Screen name="results/[id]" options={{ title: 'Your gift idea' }} />
      <Stack.Screen name="gift/[id]" options={{ title: 'Your gift' }} />
      <Stack.Screen name="unwrap/[orderId]" options={{ title: 'A gift for you' }} />
      <Stack.Screen name="product/[slug]" options={{ title: '' }} />
      <Stack.Screen name="collection/[...path]" options={{ title: 'Shop' }} />
      <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
      <Stack.Screen name="checkout/done" options={{ title: '' }} />
      <Stack.Screen name="order/[id]" options={{ title: 'Order' }} />
      <Stack.Screen name="orders" options={{ title: 'My orders' }} />
      <Stack.Screen name="wishlist" options={{ title: 'Wishlist' }} />
      <Stack.Screen name="addresses" options={{ title: 'Addresses' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="bespoke/index" options={{ title: 'Bespoke' }} />
      <Stack.Screen name="bespoke/new" options={{ title: 'New request' }} />
      <Stack.Screen name="bespoke/[id]" options={{ title: 'Your request' }} />
      <Stack.Screen name="bespoke/chat" options={{ title: 'Chat' }} />
      <Stack.Screen name="bespoke/call" options={{ title: 'Call' }} />
      <Stack.Screen name="enquire" options={{ title: 'Enquiry' }} />
      <Stack.Screen name="hamper" options={{ title: 'Build a hamper' }} />
      <Stack.Screen name="build/[id]" options={{ title: 'Build your hamper' }} />
      <Stack.Screen name="ai-hampers" options={{ title: 'Your hampers' }} />
      <Stack.Screen name="ai-hamper/[id]" options={{ title: 'Your hamper' }} />
    </Stack>
    </>
  );
}

export default function Root() {
  const [loaded] = useFonts({ CormorantGaramond_600SemiBold, Jost_400Regular, Jost_500Medium });
  if (!loaded) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider><StatusBar style="dark" /><Shell />{LIVE ? <HamperWatcher /> : null}<ToastHost /><LockGuard /></SessionProvider>
    </QueryClientProvider>
  );
}
