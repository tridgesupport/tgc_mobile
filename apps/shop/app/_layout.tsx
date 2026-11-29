import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond';
import { Jost_400Regular, Jost_500Medium } from '@expo-google-fonts/jost';
import { colors, ToastHost } from '@tgc/ui';
import { SessionProvider, useAuth } from '../src/session';
import { LIVE } from '../src/api';
import { HamperWatcher } from '../src/HamperWatcher';

SplashScreen.preventAutoHideAsync();
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 2 } } });

function Shell() {
  const { loading } = useAuth();
  useEffect(() => { if (!loading) SplashScreen.hideAsync(); }, [loading]);
  if (loading) return null;
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: colors.cream }, headerShadowVisible: false, headerTitleStyle: { fontFamily: 'Jost_500Medium' }, contentStyle: { backgroundColor: colors.cream } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ title: 'Sign in', presentation: 'modal' }} />
      <Stack.Screen name="product/[slug]" options={{ title: '' }} />
      <Stack.Screen name="collection/[...path]" options={{ title: '' }} />
      <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
      <Stack.Screen name="order/[id]" options={{ title: 'Order' }} />
      <Stack.Screen name="orders" options={{ title: 'My orders' }} />
      <Stack.Screen name="wishlist" options={{ title: 'Wishlist' }} />
      <Stack.Screen name="addresses" options={{ title: 'Addresses' }} />
      <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
      <Stack.Screen name="bespoke/index" options={{ title: 'Bespoke' }} />
      <Stack.Screen name="bespoke/new" options={{ title: 'New request' }} />
      <Stack.Screen name="bespoke/[id]" options={{ title: 'Your request' }} />
      <Stack.Screen name="bespoke/chat" options={{ title: 'Chat' }} />
      <Stack.Screen name="enquire" options={{ title: 'Enquiry' }} />
      <Stack.Screen name="hamper" options={{ title: 'Build a hamper' }} />
      <Stack.Screen name="ai-hampers" options={{ title: 'Your hampers' }} />
      <Stack.Screen name="ai-hamper/[id]" options={{ title: 'Your hamper' }} />
    </Stack>
  );
}

export default function Root() {
  const [loaded] = useFonts({ CormorantGaramond_600SemiBold, Jost_400Regular, Jost_500Medium });
  if (!loaded) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider><StatusBar style="dark" /><Shell />{LIVE ? <HamperWatcher /> : null}<ToastHost /></SessionProvider>
    </QueryClientProvider>
  );
}
