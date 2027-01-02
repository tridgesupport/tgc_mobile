import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { storeApi, useAuth, useMode } from '@tgc/core';
import { useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReadOnlyBanner, colors, fonts , headerLook, tabIcon, tabLook } from '@tgc/ui';

function PendingBanner() {
  const { readOnly } = useMode();
  const top = useSafeAreaInsets().top; // the read-only notice above already covers the status bar
  return (
    <View style={{ backgroundColor: colors.sand, paddingTop: (readOnly ? 0 : top) + 8, paddingBottom: 8, paddingHorizontal: 16 }}>
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 20, color: colors.ink }}>
        Your account is awaiting approval. You can set up your catalogue meanwhile.
      </Text>
    </View>
  );
}

export default function VendorTabs() {
  const { user } = useAuth();
  const { readOnly } = useMode(); // the banner above already covers the status bar
  const vid = user?.vendor_id;
  const gate = useQuery({ queryKey: ['vendor-gate', vid], queryFn: () => storeApi.vendor(vid!), staleTime: 60_000, enabled: !!vid });
  const status = (gate.data as { status?: string } | undefined)?.status;
  const waiting = !!status && status !== 'active';
  if (!user) return <Redirect href="/login" />;
  if (user.role === 'admin') return <Redirect href="/(admin)" />;
  return (
    <View style={{ flex: 1 }}>
    <ReadOnlyBanner />
    {waiting ? <PendingBanner /> : null}
    <Tabs screenOptions={{ ...tabLook, ...headerLook, headerStatusBarHeight: readOnly || waiting ? 0 : undefined }}>
      <Tabs.Screen name="index" options={{ title: 'Home', headerTitle: 'TGC Store', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: tabIcon('cube') }} />
      <Tabs.Screen name="catalogue" options={{ title: 'Catalogue', tabBarIcon: tabIcon('pricetags') }} />
      <Tabs.Screen name="bespoke" options={{ title: 'Bespoke', tabBarIcon: tabIcon('chatbubbles') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('person') }} />
    </Tabs>
    </View>
  );
}
