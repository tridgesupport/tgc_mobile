import React from 'react';
import { Tabs } from 'expo-router';
import { colors, fonts, tabIcon, tabLook } from '@tgc/ui';
import { useCart } from '../../src/session';

export default function TabsLayout() {
  const { count } = useCart();
  return (
    <Tabs screenOptions={{ headerShown: false, ...tabLook }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home') }} />
      <Tabs.Screen name="shop" options={{ title: 'Shop', tabBarIcon: tabIcon('grid') }} />
      <Tabs.Screen name="find" options={{ title: 'Find', tabBarIcon: tabIcon('gift') }} />
      <Tabs.Screen name="cart" options={{ title: 'Cart', tabBarIcon: tabIcon('bag'), tabBarBadge: count || undefined,
        tabBarBadgeStyle: { backgroundColor: colors.ink, color: colors.cream, fontFamily: fonts.sansMedium, fontSize: 12 } }} />
      <Tabs.Screen name="account" options={{ title: 'Account', tabBarIcon: tabIcon('person') }} />
    </Tabs>
  );
}
