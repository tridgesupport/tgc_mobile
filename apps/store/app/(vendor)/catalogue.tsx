import React, { useEffect, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { PAGE, storeApi, useAuth, usePendingIds, type Product } from '@tgc/core';
import { Badge, Body, Card, EmptyState, ErrorRetry, Input, ProductImage, Row, Skeleton, formatINR } from '@tgc/ui';

export default function Catalogue() {
  const { user } = useAuth();
  const router = useRouter();
  const vid = user!.vendor_id!;
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const pending = usePendingIds();
  useEffect(() => { const t = setTimeout(() => setSearch(text.trim()), 350); return () => clearTimeout(t); }, [text]);

  const q = useInfiniteQuery({
    queryKey: ['catalogue', vid, search], staleTime: 60_000, initialPageParam: 0,
    queryFn: ({ pageParam }) => storeApi.catalogue(vid, pageParam, search),
    getNextPageParam: (last, all) => (all.length * PAGE >= last.count ? undefined : all.length * PAGE),
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <View style={{ flex: 1 }}>
      <View style={{ padding: 16, paddingBottom: 0 }}>
        <Input placeholder="Search products" value={text} onChangeText={setText} />
      </View>
      {q.isLoading ? <Skeleton /> : q.isError && !q.data ? <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} /> : (
        <FlashList
          data={items} keyExtractor={(p) => p.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
          refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { void q.refetch(); }} />}
          onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
          ListEmptyComponent={<EmptyState text="No products found." />}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          renderItem={({ item }: { item: Product }) => {
            const qty = item.inventory_quantity ?? null;
            return (
              <Card onPress={() => router.push({ pathname: '/product/[id]', params: { id: item.id, data: JSON.stringify(item) } })}>
                <Row>
                  <ProductImage uri={item.imagekit_optimized_url || item.imagekit_url} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Body numberOfLines={1} style={{ fontWeight: '600' }}>{item.title}</Body>
                    <Body muted>{formatINR(item.vendor_price ?? item.price)} · Stock {qty ?? '—'}</Body>
                    <Row style={{ gap: 6 }}>
                      {qty != null && qty <= 5 ? <Badge text={qty === 0 ? 'Out of stock' : 'Low stock'} tone="warn" /> : null}
                      {item.show_product === false ? <Badge text="Hidden" /> : null}
                      {pending.has(item.id) ? <Badge text="Pending sync" tone="danger" /> : null}
                    </Row>
                  </View>
                </Row>
              </Card>
            );
          }}
        />
      )}
    </View>
  );
}
