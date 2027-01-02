import React from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, Button, Badge, EmptyState, formatINR, radius } from '@tgc/ui';
import { PAD } from '../../src/ui';
import { OrderStatus, useData } from '../../src/session';
import { LIVE } from '../../src/api';
import LiveOrder from '../../src/live/LiveOrder';

const STEPS: { s: OrderStatus; label: string }[] = [{ s: 'confirmed', label: 'Confirmed' }, { s: 'packed', label: 'Packed by maker' }, { s: 'shipped', label: 'Shipped' }, { s: 'delivered', label: 'Delivered' }];

function DemoOrder() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { orders, cancelOrder } = useData();
  const o = orders.find(x => x.id === id);
  if (!o) return <EmptyState text="Order not found." />;
  const at = STEPS.findIndex(x => x.s === o.status);
  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 60, gap: 14 }}>
      {fresh ? (
        <View style={s.thanks}>
          <Ionicons name="checkmark-circle" size={44} color={colors.gold} />
          <Text style={s.title} testID="order-thanks">Thank you!</Text>
          <Text style={s.m}>Your order {o.id} is confirmed.</Text>
        </View>
      ) : <View style={s.row}><Text style={s.title}>Order {o.id}</Text></View>}
      <View style={s.row}><Text style={s.m}>{new Date(o.createdAt).toLocaleDateString()}</Text>
        <Badge text={o.status} tone={o.status === 'cancelled' ? 'danger' : o.status === 'delivered' ? 'ok' : 'neutral'} /></View>
      {o.status !== 'cancelled' ? (
        <View style={s.card}>
          {STEPS.map((st, i) => (
            <View key={st.s} style={s.step}>
              <Ionicons name={i <= at ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={i <= at ? colors.gold : colors.muted} />
              <Text style={[s.b, i > at && { color: colors.muted }]}>{st.label}</Text>
            </View>
          ))}
          {o.tracking ? <Text style={s.m}>Tracking: {o.tracking}</Text> : null}
        </View>
      ) : null}
      <View style={s.card}>
        {o.lines.map(l => <View key={l.key} style={s.row}><Text style={[s.m, { flex: 1 }]} numberOfLines={2}>{l.qty} × {l.name}{l.variant ? ` (${l.variant})` : ''}</Text><Text style={s.m}>{formatINR((l.price ?? 0) * l.qty)}</Text></View>)}
        <View style={s.row}><Text style={s.m}>Delivery</Text><Text style={s.m}>{o.delivery ? formatINR(o.delivery) : 'Free'}</Text></View>
        <View style={s.row}><Text style={s.b}>Total</Text><Text style={s.b}>{formatINR(o.total)}</Text></View>
        <Text style={s.m}>Paid via {o.payment.toUpperCase()}{o.paymentId !== 'COD' ? ` · ${o.paymentId}` : ''}</Text>
      </View>
      <View style={s.card}>
        <Text style={s.b}>{o.address.name} · {o.address.phone}</Text>
        <Text style={s.m}>{o.address.line1}, {o.address.city}, {o.address.state} {o.address.pin}</Text>
        {o.giftMessage ? <Text style={s.m}>Card: “{o.giftMessage}”</Text> : null}
      </View>
      {o.status === 'confirmed' ? <Button title="Cancel order" kind="ghost" onPress={() => cancelOrder(o.id)} /> : null}
      <Button title="Continue shopping" kind="ghost" onPress={() => router.replace('/(tabs)')} />
    </ScrollView>
  );
}

export default LIVE ? LiveOrder : DemoOrder;

const s = StyleSheet.create({
  thanks: { alignItems: 'center', gap: 4, paddingVertical: 12 },
  title: { fontFamily: fonts.serif, fontSize: 32, color: colors.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  card: { padding: 16, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, gap: 8 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  b: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  m: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
});
