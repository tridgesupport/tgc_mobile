import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, useMode } from '@tgc/core';
import { View } from 'react-native';
import { ReadOnlyBanner, colors } from '@tgc/ui';

const icon = (name: React.ComponentProps<typeof Ionicons>['name']) => ({ color, size }: { color: any; size: number }) =>
  <Ionicons name={name} color={color} size={size} />;

export default function AdminTabs() {
  const { user } = useAuth();
  const { readOnly } = useMode(); // the banner above already covers the status bar
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'admin') return <Redirect href="/(vendor)" />;
  return (
    <View style={{ flex: 1 }}>
    <ReadOnlyBanner />
    <Tabs screenOptions={{
      tabBarActiveTintColor: colors.ink, tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { backgroundColor: colors.cream, borderTopColor: colors.sand },
      tabBarLabelStyle: { fontFamily: 'Jost_500Medium' },
      headerStatusBarHeight: readOnly ? 0 : undefined,
      headerStyle: { backgroundColor: colors.cream }, headerTitleStyle: { fontFamily: 'Jost_500Medium' },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarButtonTestID: 'adminTab.index', tabBarIcon: icon('home-outline') }} />
      <Tabs.Screen name="approvals" options={{ title: 'Approvals', tabBarButtonTestID: 'adminTab.approvals', tabBarIcon: icon('checkmark-done-outline') }} />
      <Tabs.Screen name="vendors" options={{ title: 'Vendors', tabBarButtonTestID: 'adminTab.vendors', tabBarIcon: icon('storefront-outline') }} />
      <Tabs.Screen name="catalogue" options={{ title: 'Catalogue', tabBarButtonTestID: 'adminTab.catalogue', tabBarIcon: icon('albums-outline') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarButtonTestID: 'adminTab.more', tabBarIcon: icon('ellipsis-horizontal') }} />
    </Tabs>
    </View>
  );
}
