import React, { useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { PAGE, storeApi, showToast, useDebounced, type Product } from '@tgc/core';
import { ActionButton, Badge, Body, Button, Card, EmptyState, ErrorRetry, ProductImage, Row, SearchBar, Segmented, Skeleton, colors, formatINR, fonts } from '@tgc/ui';

type P = Product & Record<string, any>;
const blocking = (p: P) => (p.review_flags || []).some((f: any) => f.blocking);

export default function Approvals() {
  const router = useRouter();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [vendor, setVendor] = useState('');
  const [source, setSource] = useState('all');
  const [onlyBlockers, setOnlyBlockers] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const dq = useDebounced(search);
  const q = useInfiniteQuery({
    queryKey: ['pending', vendor], staleTime: 15_000, initialPageParam: 0,
    queryFn: ({ pageParam }) => storeApi.pendingFiltered(pageParam as number, { vendor_id: vendor || undefined }),
    getNextPageParam: (last, all) => (last.products.length < PAGE ? undefined : all.length * PAGE),
  });
  const scores = useQuery({ queryKey: ['ai-scores'], queryFn: storeApi.aiScores, staleTime: 120_000 });
  const vendors = useQuery({ queryKey: ['vendor-names'], queryFn: () => storeApi.vendors(0), staleTime: 300_000 });
  const all: P[] = q.data?.pages.flatMap((p) => p.products) ?? [];
  const sources = useMemo(
    () => ['all', ...Array.from(new Set(all.map((p) => p.import_source).filter(Boolean)))] as string[],
    [all.length], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const items = all.filter((p) => {
    if (source !== 'all' && p.import_source !== source) return false;
    if (onlyBlockers && !blocking(p)) return false;
    const t = dq.trim().toLowerCase();
    return !t || `${p.title} ${p.vendor_brand_name} ${p.vendor_id}`.toLowerCase().includes(t);
  });
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const after = () => { setSel([]); qc.invalidateQueries({ queryKey: ['pending'] }); qc.invalidateQueries({ queryKey: ['admin-summary'] }); };

  const bulkReject = () => Alert.alert(`Reject ${sel.length} products?`, 'They will be removed from the pending list.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Reject', style: 'destructive', onPress: async () => {
      setBusy(true);
      let ok = 0; let err = '';
      for (const id of sel) { try { await storeApi.rejectProduct(id); ok++; } catch (e: any) { err = e.message; break; } }
      setBusy(false); showToast(`Rejected ${ok}${err ? ` (stopped: ${err})` : ''}`); after();
    } },
  ]);
  const bulkApprove = () => Alert.alert(`Approve ${sel.length} products?`,
    'Each is approved with its first image, title, price and current levels. Items missing level 1 or 2 are skipped.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Approve', onPress: async () => {
      setBusy(true);
      let ok = 0; let skipped = 0; let err = '';
      for (const id of sel) {
        const p = all.find((x) => x.id === id);
        if (!p || !p.level_1 || !p.level_2) { skipped++; continue; }
        const first = (p.assets || [])[0];
        try {
          await storeApi.approvePending(id, {
            assets: [{ url: first?.url || p.imagekit_url, type: first?.type || 'image' }],
            brand: p.vendor_brand_name || p.vendor_id || '', product_name: p.title || '', product_description: p.description || '',
            price: String(p.vendor_price ?? ''), level_1: p.level_1, level_2: p.level_2, level_3: p.level_3 || '', level_4: p.level_4 || '',
            level_5: p.level_5 || '', level_6: p.level_6 || '',
          }); ok++;
        } catch (e: any) { err = e.message; skipped++; }
      }
      setBusy(false); showToast(`Approved ${ok}, skipped ${skipped}${err ? `: ${err}` : ''}`); after();
    } },
  ]);

  const header = (
    <View style={{ paddingTop: 4, marginHorizontal: -16 }}>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search title or vendor" />
      <Segmented value={vendor || 'all'} onChange={(v) => setVendor(v === 'all' ? '' : v)}
        options={[{ value: 'all', label: 'All vendors' }, ...(vendors.data?.vendors ?? []).map((v) => ({ value: v.id, label: v.brand_name || v.id }))]} />
      {sources.length > 2 && <Segmented value={source} onChange={setSource} options={sources.map((s) => ({ value: s, label: s === 'all' ? 'Any source' : s }))} />}
      <Row style={{ paddingHorizontal: 16, paddingBottom: 8, justifyContent: 'space-between' }}>
        <Pressable onPress={() => setOnlyBlockers(!onlyBlockers)}><Badge text={onlyBlockers ? 'Blockers only, on' : 'Blockers only'} tone={onlyBlockers ? 'danger' : 'neutral'} /></Pressable>
        <Pressable onPress={() => router.push('/quality')}><Body style={{ textDecorationLine: 'underline' }}>Quality</Body></Pressable>
        <Pressable onPress={() => router.push('/levels')}><Body style={{ textDecorationLine: 'underline' }}>Level changes</Body></Pressable>
      </Row>
    </View>
  );

  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  return (
    <View style={{ flex: 1 }}>
      <FlashList
        data={items} keyExtractor={(p) => p.id} ListHeaderComponent={header} extraData={sel}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: sel.length ? 140 : 24 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { void q.refetch(); }} />}
        onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
        ListEmptyComponent={<EmptyState text={all.length ? 'No matches.' : 'Nothing waiting for approval.'} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }: { item: P }) => {
          const sc = scores.data?.scores?.[item.id];
          const on = sel.includes(item.id);
          return (
            <Card onPress={() => router.push({ pathname: '/approve/[id]', params: { id: item.id } })} style={on ? { borderColor: colors.ok, borderWidth: 2 } : undefined}>
              <Row>
                <ProductImage uri={item.imagekit_optimized_url || item.imagekit_url || item.assets?.[0]?.url} size={72} />
                <View style={{ flex: 1 }}>
                  <Body style={{ fontFamily: fonts.sansMedium }} numberOfLines={2}>{item.title}</Body>
                  <Body muted numberOfLines={1}>{item.vendor_brand_name || item.vendor_id} · {formatINR(item.vendor_price)}</Body>
                  <Row style={{ flexWrap: 'wrap', gap: 4 }}>
                    {blocking(item) ? <Badge text="Needs check" tone="danger" /> : null}
                    {!item.level_1 || !item.level_2 ? <Badge text="No levels" tone="warn" /> : null}
                    {item.import_source ? <Badge text={item.import_source} /> : null}
                    {sc != null ? <Badge text={`AI ${typeof sc === 'object' ? (sc.score ?? sc.overall ?? '') : sc}`} /> : null}
                  </Row>
                </View>
              </Row>
              <Pressable onPress={() => toggle(item.id)} hitSlop={6} style={{ marginTop: 8 }}>
                <Body style={{ color: on ? colors.ok : colors.muted }}>{on ? 'Selected (tap to unselect)' : 'Select for bulk actions'}</Body>
              </Pressable>
            </Card>
          );
        }}
      />
      {sel.length > 0 && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: colors.cream, borderTopWidth: 1, borderTopColor: colors.line }}>
          <Body style={{ marginBottom: 6 }}>{sel.length} selected</Body>
          <Row>
            <View style={{ flex: 1 }}><ActionButton title="Reject" kind="ghost" loading={busy} onPress={bulkReject} /></View>
            <View style={{ flex: 1 }}><ActionButton title="Approve" loading={busy} onPress={bulkApprove} /></View>
            <View style={{ flex: 0.7 }}><Button title="Clear" kind="ghost" onPress={() => setSel([])} /></View>
          </Row>
        </View>
      )}
    </View>
  );
}
