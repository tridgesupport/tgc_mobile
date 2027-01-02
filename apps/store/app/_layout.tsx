import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { focusManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond';
import { Jost_400Regular, Jost_500Medium } from '@expo-google-fonts/jost';
import { AuthProvider, persister, queryClient, startOfflineSync, useAuth } from '@tgc/core';
import { AppState, View } from 'react-native';
import { CallSetupPrompt, LockGuard, ToastHost, colors, headerLook } from '@tgc/ui';
import { useCalls } from '../components/calls';

SplashScreen.preventAutoHideAsync();
// No timed refreshes while the app is in the background: each request wakes the database.
AppState.addEventListener('change', s => focusManager.setFocused(s === 'active'));

function Shell() {
  const { loading, user } = useAuth();
  useEffect(() => { if (!loading) SplashScreen.hideAsync(); }, [loading]);
  useEffect(() => (user ? startOfflineSync() : undefined), [user]);
  useCalls(loading ? null : user?.vendor_id ?? null);
  if (loading) return null;
  return (
    <>
    {user?.vendor_id ? <CallSetupPrompt /> : null}
    <Stack screenOptions={{ ...headerLook, contentStyle: { backgroundColor: colors.cream } }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      <Stack.Screen name="forgot" options={{ headerShown: false }} />
      <Stack.Screen name="register-account" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ title: "Register your brand" }} />
      <Stack.Screen name="(vendor)" options={{ headerShown: false }} />
      <Stack.Screen name="(admin)" options={{ headerShown: false }} />
      <Stack.Screen name="bespoke/[rid]" options={{ title: 'Bespoke chat' }} />
      <Stack.Screen name="bespoke/call" options={{ title: 'Call' }} />
    </Stack>
    </>
  );
}

export default function Root() {
  const [loaded] = useFonts({ CormorantGaramond_600SemiBold, Jost_400Regular, Jost_500Medium });
  if (!loaded) return null;
  return (
    <PersistQueryClientProvider client={queryClient} persistOptions={{ persister, maxAge: 24 * 60 * 60 * 1000 }}>
      <AuthProvider>
        <StatusBar style="dark" />
        <View style={{ flex: 1 }}>
          <Shell />
          <ToastHost />
          <LockGuard />
        </View>
      </AuthProvider>
    </PersistQueryClientProvider>
  );
}
