import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors, fonts, Button, Body, Group, Input, LegalLinks, ListRow } from '@tgc/ui';
import { PAD } from '../../src/ui';
import { LIVE } from '../../src/api';
import { useOrders } from '../../src/live/queries';
import { useAuth, useData, useWishlist } from '../../src/session';

const go = (href: string) => () => router.push(href as never);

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
            <Group style={s.group}>
              <ListRow testID="row-My orders" icon="receipt-outline" title="My orders" value={orderCount || undefined} onPress={go('/orders')} />
              <ListRow testID="row-Wishlist" icon="heart-outline" title="Wishlist" value={wish.slugs.length || undefined} onPress={go('/wishlist')} />
              <ListRow testID="row-Notifications" icon="notifications-outline" title="Notifications" value={unread ? `${unread} new` : undefined} onPress={go('/notifications')} />
              <ListRow testID="row-Addresses" icon="location-outline" title="Addresses" onPress={go('/addresses')} />
            </Group>
            <Group style={s.group}>
              <ListRow testID="row-Bespoke requests" icon="brush-outline" title="Bespoke requests" onPress={go('/bespoke')} />
              {LIVE ? <ListRow testID="row-Your hampers" icon="gift-outline" title="Your hampers" onPress={go('/ai-hampers')} /> : null}
              <ListRow testID="row-How The Gift Collective works" icon="help-circle-outline" title="How The Gift Collective works" onPress={go('/welcome')} />
            </Group>
            <Group style={s.group}>
              <ListRow testID="row-Sign out" icon="log-out-outline" title="Sign out" onPress={signOut} />
              <ListRow testID="row-Delete account" icon="trash-outline" title="Delete account" tone="danger" onPress={confirmDelete} />
            </Group>
            <LegalLinks />
          </>
        ) : (
          <>
            <Body muted>Sign in to keep your cart, wishlist and orders across devices.</Body>
            <Button title="Sign in or create account" onPress={() => router.push('/login')} style={{ marginTop: 16 }} />
            <Group style={s.group}>
              <ListRow testID="row-My orders" icon="receipt-outline" title="My orders" onPress={go('/orders')} />
              <ListRow testID="row-Wishlist" icon="heart-outline" title="Wishlist" value={wish.slugs.length || undefined} onPress={go('/wishlist')} />
              <ListRow testID="row-Notifications" icon="notifications-outline" title="Notifications" onPress={go('/notifications')} />
            </Group>
            <Group style={s.group}>
              <ListRow testID="row-Bespoke requests" icon="brush-outline" title="Bespoke requests" onPress={go('/bespoke')} />
              <ListRow testID="row-How The Gift Collective works" icon="help-circle-outline" title="How The Gift Collective works" onPress={go('/welcome')} />
            </Group>
            <LegalLinks />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 40, color: colors.ink, marginBottom: 8 },
  name: { fontFamily: fonts.sansMedium, fontSize: 20, color: colors.ink },
  group: { marginTop: 24 },
});
