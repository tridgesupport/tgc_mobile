import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { useAuth, useMode } from '@tgc/core';
import { View } from 'react-native';
import { ReadOnlyBanner, colors , headerLook, tabIcon, tabLook } from '@tgc/ui';

export default function AdminTabs() {
  const { user } = useAuth();
  const { readOnly } = useMode(); // the banner above already covers the status bar
  if (!user) return <Redirect href="/login" />;
  if (user.role !== 'admin') return <Redirect href="/(vendor)" />;
  return (
    <View style={{ flex: 1 }}>
    <ReadOnlyBanner />
    <Tabs screenOptions={{ ...tabLook, ...headerLook, headerStatusBarHeight: readOnly ? 0 : undefined }}>
      <Tabs.Screen name="index" options={{ title: 'Home', headerTitle: 'TGC Store', tabBarButtonTestID: 'adminTab.index', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen name="approvals" options={{ title: 'Approvals', tabBarButtonTestID: 'adminTab.approvals', tabBarIcon: tabIcon('checkmark-done') }} />
      <Tabs.Screen name="vendors" options={{ title: 'Vendors', tabBarButtonTestID: 'adminTab.vendors', tabBarIcon: tabIcon('storefront') }} />
      <Tabs.Screen name="catalogue" options={{ title: 'Catalogue', tabBarButtonTestID: 'adminTab.catalogue', tabBarIcon: tabIcon('albums') }} />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarButtonTestID: 'adminTab.more', tabBarIcon: tabIcon('ellipsis-horizontal') }} />
    </Tabs>
    </View>
  );
}
