import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, Button, Body, Input, LegalLinks } from '@tgc/ui';
import { PAD } from '../../src/ui';
import { LIVE } from '../../src/api';
import { useOrders } from '../../src/live/queries';
import { useAuth, useData, useWishlist } from '../../src/session';

function Row({ icon, label, href, badge, onPress, danger }: { icon: keyof typeof Ionicons.glyphMap; label: string; href?: string; badge?: number; onPress?: () => void; danger?: boolean }) {
  return (
    <Pressable style={s.row} onPress={onPress ?? (() => router.push(href as never))} testID={`row-${label}`}>
      <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.ink} />
      <Text style={[s.rowText, danger && { color: colors.danger }]}>{label}</Text>
      {badge ? <View style={s.badge}><Text style={s.badgeText}>{badge}</Text></View> : null}
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

export default function Account() {
  const { user, signOut, updateUser } = useAuth();
  const { unread, orders, deleteAccount } = useData();
  const wish = useWishlist();
  const live = useOrders();
  const orderCount = LIVE ? live.data?.length ?? 0 : orders.length;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(user?.name ?? '');

  const confirmDelete = () => Alert.alert('Delete account?', 'This permanently deletes your account, saved addresses, cart and wishlist. Order records are kept as the law requires.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { deleteAccount().catch((e: Error) => Alert.alert('Could not delete your account', e.message)); } },
  ]);

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }}>
        <Text style={s.title}>Account</Text>
        {user ? (
          <>
            {editing ? (
              <View style={{ gap: 8 }}>
                <Input label="Name" value={name} onChangeText={setName} testID="edit-name" />
                <Button title="Save" onPress={() => { updateUser({ name: name.trim() }); setEditing(false); }} disabled={!name.trim()} />
              </View>
            ) : (
              <Pressable onPress={() => { setName(user.name ?? ''); setEditing(true); }}>
                <Text style={s.name} testID="account-name">{user.name || 'Welcome'}</Text>
                <Body muted>{user.email}  ·  Edit name</Body>
              </Pressable>
            )}
            <View style={{ marginTop: 20 }}>
              <Row icon="receipt-outline" label="My orders" href="/orders" badge={orderCount || undefined} />
              <Row icon="heart-outline" label="Wishlist" href="/wishlist" badge={wish.slugs.length || undefined} />
              <Row icon="location-outline" label="Addresses" href="/addresses" />
              <Row icon="notifications-outline" label="Notifications" href="/notifications" badge={unread || undefined} />
              <Row icon="brush-outline" label="Bespoke requests" href="/bespoke" />
              {LIVE ? <Row icon="gift-outline" label="Your hampers" href="/ai-hampers" /> : null}
              <Row icon="help-circle-outline" label="How The Gift Collective works" href="/welcome" />
              <Row icon="log-out-outline" label="Sign out" onPress={signOut} />
              <Row icon="trash-outline" label="Delete account" onPress={confirmDelete} danger />
            </View>
            <LegalLinks />
          </>
        ) : (
          <>
            <Body muted>Sign in to keep your cart, wishlist and orders across devices.</Body>
            <Button title="Sign in or create account" onPress={() => router.push('/login')} style={{ marginTop: 16 }} />
            <View style={{ marginTop: 20 }}>
              <Row icon="receipt-outline" label="My orders" href="/orders" />
              <Row icon="heart-outline" label="Wishlist" href="/wishlist" badge={wish.slugs.length || undefined} />
              <Row icon="notifications-outline" label="Notifications" href="/notifications" />
              <Row icon="brush-outline" label="Bespoke requests" href="/bespoke" />
              <Row icon="help-circle-outline" label="How The Gift Collective works" href="/welcome" />
            </View>
            <LegalLinks />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 34, color: colors.ink, marginBottom: 12 },
  name: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: colors.sand },
  rowText: { flex: 1, fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.sansMedium, fontSize: 12, color: '#fff' },
});
