import React, { useEffect, useState } from 'react';
import { Alert, RefreshControl, View, Pressable } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { PAGE, showToast, storeApi, useAuth, usePendingIds, type BulkUpdates, type Product } from '@tgc/core';
import {
  ActionButton, Badge, Body, Button, Card, EmptyState, ErrorRetry, Input, ProductImage, Row, Segmented, Sheet, Skeleton,
  formatINR, fonts, colors, SearchBar } from '@tgc/ui';

type Status = 'approved' | 'pending' | 'all';
type Ret = 'keep' | 'yes' | 'no';
const MAX_BULK = 200;

export default function Catalogue() {
  const { user } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const vid = user!.vendor_id!;
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<Status>('approved');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const pending = usePendingIds();
  useEffect(() => { const t = setTimeout(() => setSearch(text.trim()), 350); return () => clearTimeout(t); }, [text]);
  // A selection only makes sense for the rows on screen.
  useEffect(() => { setSelected([]); }, [search, status]);

  const q = useInfiniteQuery({
    queryKey: ['catalogue', vid, search, status], staleTime: 60_000, initialPageParam: 0,
    queryFn: ({ pageParam }) => storeApi.catalogue(vid, pageParam, search, status),
    getNextPageParam: (last, all) => (all.length * PAGE >= last.count ? undefined : all.length * PAGE),
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  const toggle = (id: string) => {
    if (selected.includes(id)) return setSelected(selected.filter((x) => x !== id));
    if (selected.length >= MAX_BULK) return showToast(`You can edit up to ${MAX_BULK} products at a time.`);
    setSelected([...selected, id]);
  };
  const stopSelecting = () => { setSelecting(false); setSelected([]); };
  const selectLoaded = () => setSelected(items.slice(0, MAX_BULK).map((p) => p.id));

  return (
    <View style={{ flex: 1 }}>
      <SearchBar placeholder="Search products" value={text} onChangeText={setText} />
      <Segmented<Status>
        options={[{ value: 'approved', label: 'Live' }, { value: 'pending', label: 'Pending approval' }, { value: 'all', label: 'All' }]}
        value={status} onChange={setStatus}
      />
      <Row style={{ paddingHorizontal: 16, paddingBottom: 8, gap: 8 }}>
        {!selecting ? (
          <Pressable testID="catalogue.select" onPress={() => setSelecting(true)} hitSlop={8} accessibilityRole="button" style={{ minHeight: 40, justifyContent: 'center' }}>
            <Body style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.goldInk }}>Select to bulk edit</Body>
          </Pressable>
        ) : (
          <>
            <Button title="Cancel" kind="ghost" onPress={stopSelecting} />
            <Button title="All shown" kind="ghost" onPress={selectLoaded} />
            <Button testID="catalogue.bulk_edit" title={`Edit ${selected.length}`} disabled={!selected.length} onPress={() => setEditing(true)} style={{ flex: 1 }} />
          </>
        )}
      </Row>
      {q.isLoading ? <Skeleton /> : q.isError && !q.data ? <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} /> : (
        <FlashList
          data={items} keyExtractor={(p) => p.id} extraData={selecting ? selected : null}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { void q.refetch(); }} />}
          onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
          ListEmptyComponent={<EmptyState text="No products found." />}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }: { item: Product }) => {
            const qty = item.inventory_quantity ?? null;
            const on = selected.includes(item.id);
            return (
              <Card
                style={on ? { borderColor: '#1C1814', borderWidth: 2 } : undefined}
                onPress={() => (selecting ? toggle(item.id)
                  : router.push({ pathname: '/product/[id]', params: { id: item.id, data: JSON.stringify(item) } }))}
              >
                <Row>
                  <ProductImage uri={item.imagekit_optimized_url || item.imagekit_url} size={72} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Body numberOfLines={1} style={{ fontFamily: fonts.sansMedium }}>{item.title}</Body>
                    <Body muted>{formatINR(item.vendor_price ?? item.price)} · Stock {qty ?? '—'}</Body>
                    <Row style={{ gap: 6 }}>
                      {item.status === 'pending' ? <Badge text="Pending approval" tone="warn" /> : null}
                      {qty != null && qty <= 5 ? <Badge text={qty === 0 ? 'Out of stock' : 'Low stock'} tone="warn" /> : null}
                      {item.show_product === false ? <Badge text="Hidden" /> : null}
                      {pending.has(item.id) ? <Badge text="Pending sync" tone="danger" /> : null}
                    </Row>
                  </View>
                  {selecting ? <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? colors.ink : colors.muted} /> : null}
                </Row>
              </Card>
            );
          }}
        />
      )}
      <BulkSheet
        visible={editing} count={selected.length} onClose={() => setEditing(false)}
        onApply={async (updates) => {
          try {
            const r = await storeApi.bulkPatchProducts(vid, selected, updates);
            qc.invalidateQueries({ queryKey: ['catalogue'] });
            qc.invalidateQueries({ queryKey: ['vendor-summary'] });
            setEditing(false);
            if (r.failed?.length) {
              // Keep the failed ones selected so they can be fixed and retried.
              setSelected(r.failed.map((f) => f.id));
              const lines = r.failed.slice(0, 5).map((f) => `• ${items.find((p) => p.id === f.id)?.title || f.id}: ${f.error}`);
              Alert.alert(`${r.updated_count} updated, ${r.failed.length} failed`, lines.join('\n'));
            } else {
              stopSelecting();
              showToast(`${r.updated_count} products updated`);
            }
          } catch (e: any) { Alert.alert('Could not update', e.message); }
        }}
      />
    </View>
  );
}

function BulkSheet({ visible, count, onClose, onApply }: {
  visible: boolean; count: number; onClose: () => void; onApply: (u: BulkUpdates) => Promise<void>;
}) {
  const [price, setPrice] = useState('');
  const [moq, setMoq] = useState('');
  const [days, setDays] = useState('');
  const [stock, setStock] = useState('');
  const [ret, setRet] = useState<Ret>('keep');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) { setPrice(''); setMoq(''); setDays(''); setStock(''); setRet('keep'); } }, [visible]);

  const apply = async () => {
    const updates: BulkUpdates = {};
    const fields = [
      ['vendor_price', price, 0.01, 'Price'], ['min_order_qty', moq, 1, 'Minimum order quantity'],
      ['delivery_days', days, 1, 'Delivery days'], ['inventory_quantity', stock, 0, 'Stock'],
    ] as const;
    for (const [key, raw, min, label] of fields) {
      if (!raw.trim()) continue;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < min || (key !== 'vendor_price' && !Number.isInteger(n))) {
        return Alert.alert(`${label} must be ${key === 'vendor_price' ? 'a number' : 'a whole number'} of at least ${min}.`);
      }
      updates[key] = n;
    }
    if (ret !== 'keep') updates.returnable = ret === 'yes';
    if (!Object.keys(updates).length) return Alert.alert('Change at least one field.');
    setBusy(true);
    try { await onApply(updates); } finally { setBusy(false); }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={`Edit ${count} products`}>
      <Body muted style={{ marginBottom: 10 }}>Blank fields stay as they are.</Body>
      <Input testID="bulk.price" label="Price (₹)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
      <Input testID="bulk.moq" label="Minimum order quantity (MOQ)" value={moq} onChangeText={setMoq} keyboardType="number-pad" />
      <Input testID="bulk.delivery_days" label="Delivery days" value={days} onChangeText={setDays} keyboardType="number-pad" />
      <Input testID="bulk.stock" label="Stock" value={stock} onChangeText={setStock} keyboardType="number-pad" />
      <Body style={{ fontFamily: fonts.sansMedium }}>Returns</Body>
      <View style={{ marginHorizontal: -16 }}>
        <Segmented<Ret>
          options={[{ value: 'keep', label: 'No change' }, { value: 'yes', label: 'Returnable' }, { value: 'no', label: 'Non-returnable' }]}
          value={ret} onChange={setRet}
        />
      </View>
      <ActionButton testID="bulk.apply" title={`Apply to ${count}`} onPress={apply} loading={busy} />
    </Sheet>
  );
}
