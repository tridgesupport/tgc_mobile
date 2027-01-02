import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { savePatch, storeApi, useAuth, type Product, type ProductPatch } from '@tgc/core';
import { ActionButton, Body, Button, Input, ProductImage, Row, Title, colors, fonts, Toggle } from '@tgc/ui';

type RetMode = 'default' | 'yes' | 'no';
const initRet = (v?: boolean | null): RetMode => (v === true ? 'yes' : v === false ? 'no' : 'default');

export default function ProductEdit() {
  const { data } = useLocalSearchParams<{ id: string; data: string }>();
  const p = JSON.parse(data) as Product;
  const { user } = useAuth();
  const router = useRouter();
  const [title, setTitle] = useState(p.title ?? '');
  const [desc, setDesc] = useState(p.description ?? '');
  const canEditText = p.status === undefined || p.status === 'approved' || p.status === 'pending';
  const [price, setPrice] = useState(String(p.vendor_price ?? p.price ?? ''));
  const [stock, setStock] = useState(String(p.inventory_quantity ?? ''));
  const [days, setDays] = useState(String(p.delivery_days ?? ''));
  const [moq, setMoq] = useState(String(p.min_order_qty ?? 1));
  const [retMode, setRetMode] = useState<RetMode>(initRet(p.returnable));
  const [visible, setVisible] = useState(p.show_product !== false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [delReason, setDelReason] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  const save = async () => {
    const patch: ProductPatch = {};
    const num = (s: string) => (s.trim() === '' ? undefined : Number(s));
    const np = num(price), ns = num(stock), nd = num(days), nm = num(moq);
    if ([np, ns, nd].some((n) => n !== undefined && (isNaN(n) || n < 0))) return Alert.alert('Enter valid numbers.');
    if (np !== undefined && np < 0.01) return Alert.alert('Price must be above 0.');
    if (nd !== undefined && (!Number.isInteger(nd) || nd < 1)) return Alert.alert('Delivery days must be a whole number of at least 1.');
    if (nm !== undefined && (isNaN(nm) || nm < 1)) return Alert.alert('Minimum order quantity must be at least 1.');
    if (canEditText) {
      if (!title.trim()) return Alert.alert('The product name cannot be empty.');
      if (title.trim() !== (p.title ?? '')) patch.title = title.trim();
      if (desc.trim() !== (p.description ?? '').trim()) patch.description = desc.trim();
    }
    if (np !== undefined && np !== Number(p.vendor_price ?? p.price)) patch.vendor_price = np;
    if (ns !== undefined && ns !== p.inventory_quantity) patch.inventory_quantity = Math.round(ns);
    if (nd !== undefined && nd !== p.delivery_days) patch.delivery_days = Math.round(nd);
    if (nm !== undefined && Math.round(nm) !== (p.min_order_qty ?? 1)) patch.min_order_qty = Math.round(nm);
    if (retMode !== initRet(p.returnable)) {
      if (retMode === 'default') {
        patch.clear_returnable_override = true;
        patch.returnable = undefined;
      } else {
        patch.returnable = retMode === 'yes';
        patch.clear_returnable_override = false;
      }
    }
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
      {canEditText ? (
        <>
          <Input testID="product.title" label="Product name" value={title} onChangeText={setTitle} />
          <Input testID="product.description" label="Description" value={desc} onChangeText={setDesc} multiline style={{ minHeight: 110, textAlignVertical: 'top' }} />
        </>
      ) : null}
      <Input testID="product.price" label="Price (₹)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
      <Input testID="product.stock" label="Stock" value={stock} onChangeText={setStock} keyboardType="number-pad" />
      <Input testID="product.moq" label="Minimum order quantity (MOQ)" value={moq} onChangeText={setMoq} keyboardType="number-pad" />
      <Input testID="product.delivery_days" label="Delivery days" value={days} onChangeText={setDays} keyboardType="number-pad" />
      <Body style={{ fontFamily: fonts.sansMedium, marginBottom: 6 }}>Return policy for this product</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {([
          ['default', 'Store default'],
          ['yes', 'Returnable'],
          ['no', 'Non-returnable'],
        ] as [RetMode, string][]).map(([val, label]) => (
          <Pressable
            key={val}
            testID={`product.returnable.${val}`}
            onPress={() => setRetMode(val)}
            style={{
              paddingVertical: 8, paddingHorizontal: 14, borderRadius: 20, borderWidth: 1,
              borderColor: retMode === val ? colors.ink : '#ccc',
              backgroundColor: retMode === val ? colors.ink : 'transparent',
            }}
          >
            <Body style={{ color: retMode === val ? '#fff' : colors.ink, fontSize: 13 }}>{label}</Body>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <Body>Visible on the website</Body>
        <Toggle testID="product.visible" value={visible} onValueChange={setVisible} />
      </View>
      {!visible && p.show_product !== false ? <Input label="Why are you hiding it? (required)" value={reason} onChangeText={setReason} /> : null}
      <ActionButton testID="product.save" title="Save" onPress={save} loading={busy} />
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
