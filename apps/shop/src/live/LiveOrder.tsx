import React from 'react';
import { ScrollView, View, Text, StyleSheet, Share } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { colors, fonts, Button, Badge, EmptyState, ErrorRetry, Skeleton, formatINR, radius } from '@tgc/ui';
import { ApiError, imgSource, ordersApi, OrderStatus, unwrapLink } from '../api';
import { formatAddress } from '../address';
import { PAD } from '../ui';
import { useAuth } from '../session';
import { SignInPrompt } from './SignInPrompt';
import { STATUS_LABEL, orderDate, orderRef, orderTone } from './orderText';

const STEPS: OrderStatus[] = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
const GIFT_STEPS: OrderStatus[] = ['pending', 'address_provided', 'confirmed', 'processing', 'shipped', 'delivered'];

export default function LiveOrder() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['orders', user?.id, id], queryFn: () => ordersApi.get(id), enabled: !!user });
  if (!user) return <SignInPrompt text="Sign in to see this order." />;
  if (q.isPending) return <Skeleton height={110} />;
  if (!q.data) {
    return q.error instanceof ApiError && q.error.status === 404
      ? <EmptyState text="Order not found." />
      : <ErrorRetry message={q.error?.message} onRetry={() => q.refetch()} />;
  }
  const o = q.data;
  const gift = o.giftingType === 'address-free';
  const steps = gift ? GIFT_STEPS : STEPS;
  const at = steps.indexOf(o.status);
  const delivery = (o.deliveryPaise ?? 0) / 100;
  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 60, gap: 14 }}>
      {fresh ? (
        <View style={s.thanks}>
          <Ionicons name="checkmark-circle" size={44} color={colors.gold} />
          <Text style={s.title} testID="order-thanks">Thank you!</Text>
          <Text style={s.m}>We have your order {orderRef(o.id)}.</Text>
        </View>
      ) : <Text style={s.title}>Order {orderRef(o.id)}</Text>}
      <View style={s.row}><Text style={s.m}>{orderDate(o.submittedAt)}</Text><Badge text={STATUS_LABEL[o.status] ?? o.status} tone={orderTone(o.status)} /></View>
      <View style={s.card}>
        {steps.map((st, i) => (
          <View key={st} style={s.step}>
            <Ionicons name={i <= at ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={i <= at ? colors.gold : colors.muted} />
            <Text style={[s.b, i > at && { color: colors.muted }]}>{STATUS_LABEL[st]}</Text>
          </View>
        ))}
        {o.trackingNumber ? <Text style={s.m} selectable>Tracking: {o.trackingNumber}</Text> : null}
        {o.trackingUrl && /^https?:\/\//i.test(o.trackingUrl)
          ? <Button title="Track delivery" kind="ghost" onPress={() => { void WebBrowser.openBrowserAsync(o.trackingUrl!); }} /> : null}
      </View>
      <View style={s.card}>
        {o.items?.map((l, i) => (
          <View key={l.id ?? i} style={s.row}>
            {l.imageUrl ? <Image source={imgSource(l.imageUrl)} style={s.thumb} contentFit="cover" /> : null}
            <View style={{ flex: 1 }}>
              <Text style={s.b} numberOfLines={2}>{l.quantity} × {l.name}</Text>
              {l.parts?.length ? <Text style={s.m}>{l.parts.map(p => p.name).join(' · ')}</Text> : null}
            </View>
            <Text style={s.m}>{l.priceVisible && l.price ? formatINR(l.price * l.quantity) : 'On request'}</Text>
          </View>
        )) ?? <Text style={s.b}>{o.quantity ? `${o.quantity} × ` : ''}{o.productName}</Text>}
        {delivery ? <View style={s.row}><Text style={s.m}>Delivery</Text><Text style={s.m}>{formatINR(delivery)}</Text></View> : null}
        {o.totalAmount ? <View style={s.row}><Text style={s.b}>Total</Text><Text style={s.b}>{formatINR(o.totalAmount)}</Text></View> : null}
        {o.paymentId === 'price_on_request' ? <Text style={s.m}>Price on request: TGC will send you a quote</Text>
          : o.paymentStatus ? <Text style={s.m}>Payment: {o.paymentStatus}{o.paymentId ? ` · ${o.paymentId}` : ''}</Text> : null}
      </View>
      <View style={s.card}>
        {gift ? (
          <>
            <Text style={s.b}>Gift to {o.recipientEmail}</Text>
            {o.recipientPhone ? <Text style={s.m}>{o.recipientPhone}</Text> : null}
          </>
        ) : o.deliveryAddressJson ? <Text style={s.b}>{o.deliveryAddressJson.recipientName} · {o.deliveryAddressJson.phone}</Text> : null}
        {o.deliveryAddressJson ? <Text style={s.m}>{formatAddress(o.deliveryAddressJson)}</Text>
          : o.deliveryAddress ? <Text style={s.m}>{o.deliveryAddress}</Text> : null}
        {o.giftMessage ? <Text style={s.m}>Message: “{o.giftMessage}”</Text> : null}
        {o.desiredDelivery ? <Text style={s.m}>Wanted by: {o.desiredDelivery}</Text> : null}
        {o.notes ? <Text style={s.m}>Notes: {o.notes}</Text> : null}
        {gift && o.giftCode && !o.deliveryAddress && o.status !== 'address_provided' ? (
          <Button title="Share gift link" testID="share-gift"
            onPress={() => { void Share.share({ message: `I've sent you a gift. Add your delivery address here: ${unwrapLink(o.id, o.giftCode!)}` }); }} />
        ) : null}
      </View>
      <Button title="Continue shopping" kind="ghost" onPress={() => router.replace('/(tabs)')} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  thanks: { alignItems: 'center', gap: 4, paddingVertical: 12 },
  title: { fontFamily: fonts.serif, fontSize: 32, color: colors.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  card: { padding: 16, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, gap: 8 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  thumb: { width: 48, height: 60, borderRadius: radius.control, backgroundColor: colors.sand },
  b: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  m: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
});
