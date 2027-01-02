import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { storeApi, useJob } from '@tgc/core';
import { ActionButton, Badge, Body, Button, Card, ImagePickGrid, Input, Row, Section, fonts } from '@tgc/ui';

type Item = { name: string; price: string; desc: string; urls: string[]; types: Record<string, string>; picked: string[]; lv: string[] };

/** Review products pulled from a store: pick images, set levels (auto-assign), then Approve & Push. */
export function PullReview({ products, brand, vendorId }: { products: any[]; brand: string; vendorId: string }) {
  const [items, setItems] = useState<Item[]>(() => products.map((p) => ({
    name: p.product_name || '', price: String(p.price ?? ''), desc: p.product_description || '',
    urls: (p.assets || []).map((a: any) => a.url), types: Object.fromEntries((p.assets || []).map((a: any) => [a.url, a.type || 'image'])),
    picked: (p.assets || []).slice(0, 1).map((a: any) => a.url), lv: ['', '', '', '', ''],
  })));
  const [bulk, setBulk] = useState(['', '']);
  const [jobId, setJobId] = useState<string | null>(null);
  const job = useJob(jobId);
  const set = (i: number, patch: Partial<Item>) => setItems((a) => a.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const autoAll = useMutation({
    mutationFn: async () => {
      const next = [...items];
      for (let i = 0; i < next.length; i++) {
        const r = await storeApi.taxonomyPreview({ title: next[i].name, description: next[i].desc });
        const p = r?.paths?.[0];
        if (p) next[i] = { ...next[i], lv: [1, 2, 3, 4, 5].map((n) => p[`level_${n}`] || '') };
      }
      return next;
    },
    onSuccess: setItems, onError: (e: Error) => Alert.alert('Auto levels failed', e.message),
  });
  const chosen = items.filter((x) => x.picked.length > 0);
  const ready = chosen.length > 0 && chosen.every((x) => x.lv[0].trim() && x.lv[1].trim());
  const push = useMutation({
    mutationFn: () => storeApi.pushToStorage({
      brand, vendor_id: vendorId,
      products: chosen.map((x) => ({
        product_name: x.name, price: x.price, product_description: x.desc, brand,
        assets: x.picked.map((u) => ({ url: u, type: x.types[u] || 'image' })),
        level_1: x.lv[0], level_2: x.lv[1], level_3: x.lv[2], level_4: x.lv[3], level_5: x.lv[4],
      })),
    }),
    onSuccess: (r) => setJobId(r.job_id), onError: (e: Error) => Alert.alert('Could not push', e.message),
  });
  const applyAll = () => setItems((a) => a.map((x) => ({ ...x, lv: [bulk[0] || x.lv[0], bulk[1] || x.lv[1], x.lv[2], x.lv[3], x.lv[4]] })));

  return (
    <View>
      <Section title={`Review ${items.length} pulled products`}>
        <Body muted>Tap images to choose. Products with no image chosen are skipped. Levels 1 and 2 are required.</Body>
        <Row>
          <View style={{ flex: 1 }}><Input label="Level 1 for all" value={bulk[0]} onChangeText={(t) => setBulk([t, bulk[1]])} /></View>
          <View style={{ flex: 1 }}><Input label="Level 2 for all" value={bulk[1]} onChangeText={(t) => setBulk([bulk[0], t])} /></View>
        </Row>
        <Button title="Apply to all" kind="ghost" onPress={applyAll} />
        <ActionButton title="Auto-assign levels" kind="ghost" allowReadOnly loading={autoAll.isPending} onPress={() => autoAll.mutate()} />
      </Section>
      {items.slice(0, 60).map((x, i) => (
        <Card key={i} style={{ marginBottom: 10 }}>
          <Body style={{ fontFamily: fonts.sansMedium }} numberOfLines={2}>{x.name} · ₹{x.price}</Body>
          <ImagePickGrid urls={x.urls.slice(0, 8)} selected={x.picked} onChange={(p) => set(i, { picked: p })} />
          <Row>
            <View style={{ flex: 1 }}><Input label="Level 1" value={x.lv[0]} onChangeText={(t) => set(i, { lv: [t, ...x.lv.slice(1)] })} /></View>
            <View style={{ flex: 1 }}><Input label="Level 2" value={x.lv[1]} onChangeText={(t) => set(i, { lv: [x.lv[0], t, ...x.lv.slice(2)] })} /></View>
          </Row>
        </Card>
      ))}
      {items.length > 60 && <Body muted>Showing the first 60 of {items.length}; the rest are skipped here.</Body>}
      <ActionButton title={`Approve & Push (${chosen.length})`} disabled={!ready || push.isPending || job.running} loading={push.isPending || job.running} onPress={() => push.mutate()} />
      {job.job?.status === 'done' && <Badge text="Pushed" tone="ok" />}
      {(job.job?.status === 'error' || job.error) && <Body style={{ color: 'crimson' }}>{job.job?.detail || job.error}</Body>}
    </View>
  );
}
