import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { Body, ErrorRetry, Skeleton, Tile, Title } from '@tgc/ui';

export default function VendorHome() {
  const { user } = useAuth();
  const router = useRouter();
  const vid = user!.vendor_id!;
  const q = useQuery({ queryKey: ['vendor-summary', vid], queryFn: () => storeApi.vendorSummary(vid), staleTime: 60_000 });

  if (q.isLoading) return <Skeleton height={90} count={3} />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const s = q.data!;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}>
      <Title>Today</Title>
      <Body muted>{user!.email}</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Tile label="Orders to ship" value={s.orders_to_ship} tone={s.orders_to_ship ? 'warn' : undefined} onPress={() => router.push('/(vendor)/orders')} />
        <Tile label="Live products" value={s.products_live} onPress={() => router.push('/(vendor)/catalogue')} />
        <Tile label="Low stock" value={s.low_stock} tone={s.low_stock ? 'warn' : undefined} onPress={() => router.push('/(vendor)/catalogue')} />
        <Tile label="Needs attention" value={s.quality_issues} tone={s.quality_issues ? 'danger' : undefined} onPress={() => router.push('/attention')} />
        <Tile label="New bespoke requests" value={s.bespoke_new} onPress={() => router.push('/(vendor)/bespoke')} />
        <Tile label="Unread messages" value={s.bespoke_unread} onPress={() => router.push('/(vendor)/bespoke')} />
      </View>
    </ScrollView>
  );
}
