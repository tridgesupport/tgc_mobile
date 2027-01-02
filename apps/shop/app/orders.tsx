import React from 'react';
import { FlatList, Pressable, Text, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, Badge, EmptyState, formatINR, radius } from '@tgc/ui';
import { PAD } from '../src/ui';
import { useData } from '../src/session';
import { LIVE } from '../src/api';
import LiveOrders from '../src/live/LiveOrders';

function DemoOrders() {
  const { orders } = useData();
  return (
    <FlatList data={orders} keyExtractor={o => o.id} contentContainerStyle={{ padding: PAD, gap: 12 }}
      ListEmptyComponent={<EmptyState text="No orders yet. Gifts you buy will show here with their delivery status." action={{ label: 'Browse the shop', onPress: () => router.navigate('/(tabs)/shop'), testID: 'orders-empty-shop' }} />}
      renderItem={({ item: o }) => (
        <Pressable style={s.card} onPress={() => router.push(`/order/${o.id}`)} testID={`order-${o.id}`}>
          <View style={s.row}><Text style={s.id}>{o.id}</Text><Badge text={o.status} tone={o.status === 'cancelled' ? 'danger' : o.status === 'delivered' ? 'ok' : 'neutral'} /></View>
          <Text style={s.m}>{new Date(o.createdAt).toLocaleDateString()} · {o.lines.reduce((n, l) => n + l.qty, 0)} {o.lines.reduce((n, l) => n + l.qty, 0) === 1 ? 'item' : 'items'}</Text>
          <Text style={s.total}>{formatINR(o.total)}</Text>
        </Pressable>
      )} />
  );
}
export default LIVE ? LiveOrders : DemoOrders;

const s = StyleSheet.create({
  card: { padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  id: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  m: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14 },
  total: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
});
