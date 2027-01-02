import React, { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { ActionButton, Badge, Body, Card, ErrorRetry, ImagePickGrid, Input, Row, Section, Skeleton, colors, Toggle } from '@tgc/ui';

const L = [1, 2, 3, 4, 5, 6] as const;

export default function ApproveProduct() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['pending-all'], queryFn: storeApi.pendingAll, staleTime: 20_000 });
  const tax = useQuery({ queryKey: ['taxonomy-names'], queryFn: storeApi.taxonomyNames, staleTime: 600_000 });
  const p: any = q.data?.products.find((x: any) => x.id === id);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [price, setPrice] = useState('');
  const [lv, setLv] = useState<string[]>(['', '', '', '', '', '']);
  const [picked, setPicked] = useState<string[]>([]);
  const [reason, setReason] = useState('');
  const [homepage, setHomepage] = useState(false);
  const [priceVisible, setPriceVisible] = useState(true);
  const [init, setInit] = useState(false);
  const [lvKey, setLvKey] = useState('');

  useEffect(() => {
    if (!p) return;
    const key = L.map((n) => p[`level_${n}`] || '').join('|');
    if (key !== lvKey) { setLvKey(key); setLv(L.map((n) => p[`level_${n}`] || '')); }
    if (!init) {
      setInit(true);
      setTitle(p.title || ''); setDesc(p.description || ''); setPrice(String(p.vendor_price ?? p.price ?? ''));
      setPicked((p.assets || []).map((a: any) => a.url).filter(Boolean).slice(0, 1));
    }
  }, [p]); // eslint-disable-line react-hooks/exhaustive-deps

  const urls: string[] = useMemo(() => {
    const a = (p?.assets || []).map((x: any) => x.url).filter(Boolean);
    return a.length ? a : [p?.imagekit_url].filter(Boolean);
  }, [p]);
  const names: string[] = tax.data?.names ?? [];
  const unknown = lv.map((v) => !!v.trim() && names.length > 0 && !names.includes(v.trim()));
  const flags: any[] = p?.review_flags || [];
  const done = () => {
    qc.invalidateQueries({ queryKey: ['pending'] }); qc.invalidateQueries({ queryKey: ['pending-all'] });
    qc.invalidateQueries({ queryKey: ['admin-summary'] }); router.back();
  };
  const err = (t: string) => (e: Error) => Alert.alert(t, e.message);
  const approve = useMutation({
    mutationFn: () => storeApi.approvePending(id, {
      assets: picked.map((u) => ({ url: u, type: (p.assets || []).find((a: any) => a.url === u)?.type || 'image' })),
      brand: p.vendor_brand_name || p.vendor_id || '', product_name: title.trim(), product_description: desc.trim(), price: price.trim(),
      level_1: lv[0].trim(), level_2: lv[1].trim(), level_3: lv[2].trim(), level_4: lv[3].trim(), level_5: lv[4].trim(), level_6: lv[5].trim(),
      is_homepage: homepage, price_visible: priceVisible,
    }),
    onSuccess: done, onError: err('Could not approve'),
  });
  const anyway = useMutation({ mutationFn: () => storeApi.approveAnyway(id, reason.trim()), onSuccess: done, onError: err('Could not approve') });
  const reject = useMutation({ mutationFn: () => storeApi.rejectProduct(id), onSuccess: done, onError: err('Could not reject') });
  const clear = useMutation({
    mutationFn: () => storeApi.clearFlags(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['pending-all'] }), onError: err('Could not clear flags'),
  });
  const auto = useMutation({
    mutationFn: () => storeApi.productTaxonomyAuto(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['pending-all'] }), onError: err('Could not auto-assign'),
  });
  const paths = useQuery({ queryKey: ['product-taxonomy', id], queryFn: () => storeApi.productTaxonomy(id), enabled: false });

  if (q.isLoading) return <Skeleton count={3} />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  if (!p) return <View style={{ padding: 16 }}><Body>This product is no longer pending.</Body></View>;
  const levelsOk = !!lv[0].trim() && !!lv[1].trim();
  const canApprove = levelsOk && picked.length > 0 && !!title.trim() && !!price.trim();

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Stack.Screen options={{ title: 'Approve product' }} />
        <Body muted style={{ marginBottom: 8 }}>{p.vendor_brand_name || p.vendor_id}{p.import_source ? ` · ${p.import_source}` : ''}</Body>
        {flags.length > 0 && (
          <Card style={{ borderColor: colors.danger, borderWidth: 1, marginBottom: 12 }}>
            {flags.map((f, i) => <Body key={i} style={{ marginBottom: 4 }}>{f.blocking ? 'Must fix: ' : 'Check: '}{f.text}</Body>)}
            <ActionButton title="Mark checked" kind="ghost" loading={clear.isPending} onPress={() => clear.mutate()} />
          </Card>
        )}
        <Section title={`Images (${picked.length} selected)`}>
          <ImagePickGrid urls={urls} selected={picked} onChange={setPicked} />
        </Section>
        <Section title="Details">
          <Input label="Title" value={title} onChangeText={setTitle} />
          <Input label="Description" value={desc} onChangeText={setDesc} multiline style={{ minHeight: 90 }} />
          <Input label="Price (₹)" value={price} onChangeText={setPrice} keyboardType="numeric" />
          <Row style={{ justifyContent: 'space-between', marginTop: 4 }}><Body>Show on homepage</Body><Toggle value={homepage} onValueChange={setHomepage} /></Row>
          <Row style={{ justifyContent: 'space-between' }}><Body>Price visible</Body><Toggle value={priceVisible} onValueChange={setPriceVisible} /></Row>
        </Section>
        <Section title="Levels (1 and 2 required)">
          {L.map((n, i) => (
            <View key={n}>
              <Input label={`Level ${n}${n <= 2 ? ' *' : ''}`} value={lv[i]} onChangeText={(t) => setLv((a) => a.map((x, j) => (j === i ? t : x)))} autoCapitalize="words" />
              {unknown[i] ? <Body style={{ color: colors.danger, marginTop: -6, marginBottom: 8 }}>Not in the taxonomy list</Body> : null}
            </View>
          ))}
          {!levelsOk && <Badge text="Level 1 and 2 needed" tone="danger" />}
          <ActionButton title="Auto levels" kind="ghost" loading={auto.isPending} onPress={() => auto.mutate()} />
          <ActionButton title="Show all paths" kind="ghost" allowReadOnly loading={paths.isFetching} onPress={() => paths.refetch()} />
          {paths.data?.paths?.map((x: any, i: number) => (
            <Body key={i} muted>{L.map((n) => x[`level_${n}`]).filter(Boolean).join(' › ')}</Body>
          ))}
        </Section>
        <ActionButton title="Approve" loading={approve.isPending} disabled={!canApprove} onPress={() => approve.mutate()} />
        <View style={{ height: 16 }} />
        <Section title="Approve anyway / reject">
          <Input label="Reason for approving anyway" value={reason} onChangeText={setReason} multiline />
          <ActionButton title="Approve anyway" kind="ghost" loading={anyway.isPending} disabled={reason.trim().length < 3} onPress={() => anyway.mutate()} />
          <ActionButton title="Reject product" kind="danger" loading={reject.isPending}
            onPress={() => Alert.alert('Reject product?', title, [{ text: 'Cancel', style: 'cancel' }, { text: 'Reject', style: 'destructive', onPress: () => reject.mutate() }])} />
        </Section>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
