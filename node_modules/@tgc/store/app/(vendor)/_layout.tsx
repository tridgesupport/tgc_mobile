import React from 'react';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@tgc/core';
import { View } from 'react-native';
import { ReadOnlyBanner, colors } from '@tgc/ui';

const icon = (name: React.ComponentProps<typeof Ionicons>['name']) => ({ color, size }: { color: any; size: number }) =>
  <Ionicons name={name} color={color} size={size} />;

export default function VendorTabs() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/login" />;
  if (user.role === 'admin') return <Redirect href="/(admin)" />;
  return (
    <View style={{ flex: 1 }}>
    <ReadOnlyBanner />
    <Tabs screenOptions={{
      tabBarActiveTintColor: colors.ink, tabBarInactiveTintColor: colors.muted,
      tabBarStyle: { backgroundColor: colors.cream, borderTopColor: colors.sand },
      tabBarLabelStyle: { fontFamily: 'Jost_500Medium' },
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
