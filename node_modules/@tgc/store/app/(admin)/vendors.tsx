import React from 'react';
import { RefreshControl, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { useInfiniteQuery } from '@tanstack/react-query';
import { PAGE, storeApi, type Vendor } from '@tgc/core';
import { Badge, Body, Card, EmptyState, ErrorRetry, Row, Skeleton } from '@tgc/ui';

export default function Vendors() {
  const router = useRouter();
  const q = useInfiniteQuery({
    queryKey: ['vendors'], staleTime: 60_000, initialPageParam: 0,
    queryFn: ({ pageParam }) => storeApi.vendors(pageParam),
    getNextPageParam: (last, all) => (last.vendors.length < PAGE ? undefined : all.length * PAGE),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const items = q.data?.pages.flatMap((p) => p.vendors) ?? [];
  return (
    <FlashList
      data={items} keyExtractor={(v) => v.id} contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { void q.refetch(); }} />}
      onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
      ListEmptyComponent={<EmptyState text="No vendors." />}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item }: { item: Vendor }) => (
        <Card onPress={() => router.push({ pathname: '/(admin)/vendor/[id]', params: { id: item.id } })}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '600', flex: 1 }} numberOfLines={1}>{item.brand_name || item.id}</Body>
            {item.status ? <Badge text={item.status} /> : null}
          </Row>
          <Body muted>{item.contact_email}</Body>
        </Card>
      )}
    />
  );
}
