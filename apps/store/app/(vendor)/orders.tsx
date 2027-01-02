import React from 'react';
import { RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { PAGE, storeApi, useAuth, type VendorOrder } from '@tgc/core';
import { Badge, Body, Card, EmptyState, ErrorRetry, Row, Skeleton, formatINR, fonts } from '@tgc/ui';

export default function Orders() {
  const { user } = useAuth();
  const router = useRouter();
  const vid = user!.vendor_id!;
  const q = useInfiniteQuery({
    queryKey: ['orders', vid], staleTime: 30_000, initialPageParam: 0,
    queryFn: ({ pageParam }) => storeApi.orders(vid, pageParam),
    getNextPageParam: (last, all) => (last.items.length < PAGE ? undefined : all.length * PAGE),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <FlashList
      data={items} keyExtractor={(o) => o.id}
      contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { void q.refetch(); }} />}
      onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
      ListEmptyComponent={<EmptyState title="No orders yet" text="When someone buys one of your products, it shows here ready to ship." />}
      ItemSeparatorComponent={() => <Body style={{ height: 10 }}>{''}</Body>}
      renderItem={({ item }: { item: VendorOrder }) => (
        <Card onPress={() => router.push({ pathname: '/order/[id]', params: { id: item.id, data: JSON.stringify(item) } })}>
          <Body style={{ fontFamily: fonts.sansMedium, fontSize: 17 }} numberOfLines={2}>{item.product_title} × {item.quantity}</Body>
          <Body muted numberOfLines={1}>{item.customer_name || 'TGC Client'} · {item.customer_order_id}</Body>
          <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
            <Badge text={item.tracking_number ? 'Shipped' : 'To ship'} tone={item.tracking_number ? 'ok' : 'warn'} />
            <Body style={{ fontFamily: fonts.sansMedium }}>{formatINR(item.total_price)}</Body>
          </Row>
        </Card>
      )}
    />
  );
}
