import React, { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { storeApi, useAuth, type VendorOrder } from '@tgc/core';
import { ActionButton, Body, Card, Input, Title, formatINR, fonts } from '@tgc/ui';

export default function OrderDetail() {
  const { data } = useLocalSearchParams<{ id: string; data: string }>();
  const o = JSON.parse(data) as VendorOrder;
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const [tracking, setTracking] = useState(o.tracking_number ?? '');
  const [url, setUrl] = useState(o.tracking_url ?? '');
  const [ship, setShip] = useState((o as any).shipping_order_id ?? '');
  const [busy, setBusy] = useState(false);
  const addr = o.shipping_address ? Object.values(o.shipping_address).filter(Boolean).join(', ') : '—';

  const save = async () => {
    if (!tracking.trim()) return Alert.alert('Add a tracking number first.');
    setBusy(true);
    try {
      await storeApi.patchOrder(user!.vendor_id!, o.id, { tracking_number: tracking.trim(), tracking_url: url.trim(), shipping_order_id: ship.trim() || undefined });
      await qc.invalidateQueries({ queryKey: ['orders'] });
      await qc.invalidateQueries({ queryKey: ['vendor-summary'] });
      router.back();
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Order' }} />
      <Title style={{ fontFamily: fonts.sansMedium, fontSize: 22 }}>{o.customer_order_id}</Title>
      <Card>
        <Body style={{ fontFamily: fonts.sansMedium }}>{o.product_title} × {o.quantity}</Body>
        <Body muted>{formatINR(o.total_price)} · {o.paid_status} · {o.fulfillment_status}</Body>
      </Card>
      <Card>
        <Body style={{ fontFamily: fonts.sansMedium }}>{o.customer_name || 'TGC Client'}</Body>
        <Body muted style={{ fontSize: 14 }}>Customer phone &amp; email protected by TGC</Body>
        <Body>{addr}</Body>
      </Card>
      <Input label="Tracking number" value={tracking} onChangeText={setTracking} autoCapitalize="characters" />
      <Input label="Tracking link (optional)" value={url} onChangeText={setUrl} autoCapitalize="none" keyboardType="url" />
      <Input label="Shipping order ID (optional)" value={ship} onChangeText={setShip} autoCapitalize="none" />
      <ActionButton title={o.tracking_number ? 'Update tracking' : 'Mark as shipped'} onPress={save} loading={busy} />
    </ScrollView>
  );
}
