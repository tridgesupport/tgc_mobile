import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { storeApi, useAuth, useMode } from '@tgc/core';
import { useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';
import { ReadOnlyBanner, colors } from '@tgc/ui';

function PendingBanner({ vendorId }: { vendorId: string }) {
  const q = useQuery({ queryKey: ['vendor-gate', vendorId], queryFn: () => storeApi.vendor(vendorId), staleTime: 60000 });
  const status = (q.data as any)?.status;
  if (!status || status === 'active') return null;
  return (
    <View style={{ backgroundColor: colors.sand, paddingVertical: 6, paddingHorizontal: 12 }}>
      <Text style={{ fontFamily: 'Jost_500Medium', color: colors.ink, textAlign: 'center' }}>
        Your account is awaiting approval. You can set up your catalogue meanwhile.
      </Text>
    </View>
  );
}

const icon = (name: React.ComponentProps<typeof Ionicons>['name']) => ({ color, size }: { color: any; size: number }) =>
  <Ionicons name={name} color={color} size={size} />;

export default function VendorTabs() {
  const { user } = useAuth();
  const { readOnly } = useMode(); // the banner above already covers the status bar
  if (!user) return <Redirect href="/login" />;
  if (user.role === 'admin') return <Redirect href="/(admin)" />;
  return (
    <View style={{ flex: 1 }}>
    <ReadOnlyBanner />
    {user.vendor_id ? <PendingBanner vendorId={user.vendor_id} /> : null}
    <Tabs screenOptions={{
      tabBarActiveTintColor: colors.ink, tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { backgroundColor: colors.cream, borderTopColor: colors.sand },
      tabBarLabelStyle: { fontFamily: 'Jost_500Medium' },
      headerStatusBarHeight: readOnly ? 0 : undefined,
      headerStyle: { backgroundColor: colors.cream }, headerTitleStyle: { fontFamily: 'Jost_500Medium' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders', tabBarIcon: icon('cube-outline') }} />
      <Tabs.Screen name="catalogue" options={{ title: 'Catalogue', tabBarIcon: icon('pricetags-outline') }} />
      <Tabs.Screen name="bespoke" options={{ title: 'Bespoke', tabBarIcon: icon('chatbubbles-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon('person-outline') }} />
    </Tabs>
    </View>
  );
}
