import React, { useState } from 'react';
import { Alert, ScrollView, Switch, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { savePatch, storeApi, useAuth, type Product, type ProductPatch } from '@tgc/core';
import { ActionButton, Body, Button, Input, ProductImage, Row, Title } from '@tgc/ui';

export default function ProductEdit() {
  const { data } = useLocalSearchParams<{ id: string; data: string }>();
  const p = JSON.parse(data) as Product;
  const { user } = useAuth();
  const router = useRouter();
  const [price, setPrice] = useState(String(p.vendor_price ?? p.price ?? ''));
  const [stock, setStock] = useState(String(p.inventory_quantity ?? ''));
  const [days, setDays] = useState(String(p.delivery_days ?? ''));
  const [visible, setVisible] = useState(p.show_product !== false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [delReason, setDelReason] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  const save = async () => {
    const patch: ProductPatch = {};
    const num = (s: string) => (s.trim() === '' ? undefined : Number(s));
    const np = num(price), ns = num(stock), nd = num(days);
    if ([np, ns, nd].some((n) => n !== undefined && (isNaN(n) || n < 0))) return Alert.alert('Enter valid numbers.');
    if (np !== undefined && np !== Number(p.vendor_price ?? p.price)) patch.vendor_price = np;
    if (ns !== undefined && ns !== p.inventory_quantity) patch.inventory_quantity = Math.round(ns);
    if (nd !== undefined && nd !== p.delivery_days) patch.delivery_days = Math.round(nd);
    if (visible !== (p.show_product !== false)) {
      patch.show_product = visible;
      if (!visible) {
        if (reason.trim().length < 3) return Alert.alert('Tell us why you are hiding this product.');
        patch.vendor_hide_reason = reason.trim();
      }
    }
    if (!Object.keys(patch).length) return router.back();
    setBusy(true);
    try {
      const r = await savePatch(user!.vendor_id!, p.id, patch);
      if (r === 'queued') Alert.alert('Saved offline', 'This change will sync when you are back online.');
      router.back();
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Edit product' }} />
      <Row style={{ marginBottom: 16 }}>
        <ProductImage uri={p.imagekit_optimized_url || p.imagekit_url} size={72} />
        <Title style={{ fontSize: 22, flex: 1 }}>{p.title}</Title>
      </Row>
      <Input label="Price (₹)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
      <Input label="Stock" value={stock} onChangeText={setStock} keyboardType="number-pad" />
      <Input label="Delivery days" value={days} onChangeText={setDays} keyboardType="number-pad" />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <Body>Visible on the website</Body>
        <Switch value={visible} onValueChange={setVisible} />
      </View>
      {!visible && p.show_product !== false ? <Input label="Why are you hiding it? (required)" value={reason} onChangeText={setReason} /> : null}
      <ActionButton title="Save" onPress={save} loading={busy} />
      <View style={{ height: 28 }} />
      {!confirmDel ? <Button title="Delete this product" kind="ghost" onPress={() => setConfirmDel(true)} /> : (
        <>
          <Input label="Why are you deleting it? (required)" value={delReason} onChangeText={setDelReason} />
          <ActionButton title="Delete product" kind="danger" disabled={delReason.trim().length < 3} onPress={async () => {
            try {
              await storeApi.patchProduct(user!.vendor_id!, p.id, { vendor_deleted: true, vendor_delete_reason: delReason.trim() });
              router.back();
            } catch (e: any) { Alert.alert('Could not delete', e.message); }
          }} />
        </>
      )}
    </ScrollView>
  );
}
