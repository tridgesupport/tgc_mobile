import React, { useState } from 'react';
import { Alert, ScrollView, Switch } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { ActionButton, Body, Input, Row, Section } from '@tgc/ui';

const TEXT: [string, string][] = [
  ['title', 'Title'], ['description', 'Description'], ['price', 'Price'], ['vendor_brand_name', 'Brand'],
  ['level_1', 'Level 1'], ['level_2', 'Level 2'], ['level_3', 'Level 3'], ['level_4', 'Level 4'], ['level_5', 'Level 5'], ['level_6', 'Level 6'],
  ['collection_description', 'Collection description'], ['collection_editorial_url', 'Collection editorial URL'],
];
const BOOLS: [string, string][] = [
  ['is_homepage', 'On homepage'], ['price_visible', 'Price visible'], ['sold_out', 'Sold out'], ['show_product', 'Show product'], ['vendor_deleted', 'Removed by vendor'],
];

export default function CatalogueEdit() {
  const { id, data } = useLocalSearchParams<{ id: string; data: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const orig: any = JSON.parse(data || '{}');
  const [f, setF] = useState<Record<string, any>>(() => ({
    ...Object.fromEntries(TEXT.map(([k]) => [k, orig[k] == null ? '' : String(orig[k] ?? (k === 'price' ? orig.vendor_price : ''))])),
    ...Object.fromEntries(BOOLS.map(([k]) => [k, k === 'price_visible' || k === 'show_product' ? orig[k] !== false : !!orig[k]])),
    min_order_qty: String(orig.min_order_qty ?? 1),
  }));
  const save = useMutation({
    mutationFn: () => {
      const body: Record<string, unknown> = {};
      for (const [k] of TEXT) if (String(f[k]) !== String(orig[k] ?? '')) body[k] = f[k];
      for (const [k] of BOOLS) if (f[k] !== (k === 'price_visible' || k === 'show_product' ? orig[k] !== false : !!orig[k])) body[k] = f[k];
      if (Number(f.min_order_qty) !== Number(orig.min_order_qty ?? 1)) body.min_order_qty = Number(f.min_order_qty);
      return storeApi.patchCatalogue(id, body);
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['approved-catalogue'] }); router.back(); },
    onError: (e: Error) => Alert.alert('Could not save', e.message),
  });
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Edit product' }} />
      <Section title="Product">
        {TEXT.map(([k, label]) => (
          <Input key={k} label={label} value={f[k]} onChangeText={(t) => setF((s) => ({ ...s, [k]: t }))} multiline={k === 'description'} />
        ))}
        <Input label="Min order qty" value={f.min_order_qty} onChangeText={(t) => setF((s) => ({ ...s, min_order_qty: t }))} keyboardType="numeric" />
        {BOOLS.map(([k, label]) => (
          <Row key={k} style={{ justifyContent: 'space-between' }}>
            <Body>{label}</Body><Switch value={!!f[k]} onValueChange={(v) => setF((s) => ({ ...s, [k]: v }))} />
          </Row>
        ))}
      </Section>
      <ActionButton title="Save" loading={save.isPending} onPress={() => save.mutate()} />
    </ScrollView>
  );
}
