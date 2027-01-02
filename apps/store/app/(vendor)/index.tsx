import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { Body, ErrorRetry, Group, LeadStat, ListRow, Skeleton, Title } from '@tgc/ui';

export default function VendorHome() {
  const { user } = useAuth();
  const router = useRouter();
  const vid = user!.vendor_id!;
  const q = useQuery({ queryKey: ['vendor-summary', vid], queryFn: () => storeApi.vendorSummary(vid), staleTime: 60_000 });
  // Shared with the tab bar's approval notice, so this costs no extra request.
  const v = useQuery({ queryKey: ['vendor-gate', vid], queryFn: () => storeApi.vendor(vid), staleTime: 60_000 });

  if (q.isLoading) return <Skeleton height={120} count={3} />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const s = q.data!;
  const brand = (v.data as { brand_name?: string } | undefined)?.brand_name;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 24 }} refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}>
      <View>
        <Title style={{ fontSize: 36 }}>{brand || 'Today'}</Title>
        <Body muted>{user!.email}</Body>
      </View>
      <LeadStat value={s.orders_to_ship} label={s.orders_to_ship === 1 ? 'order to ship' : 'orders to ship'} action="See orders" onPress={() => router.push('/(vendor)/orders')} />
      <Group title="Bespoke">
        <ListRow icon="brush-outline" title="New requests" value={s.bespoke_new} onPress={() => router.push('/(vendor)/bespoke')} />
        <ListRow icon="chatbubbles-outline" title="Unread messages" value={s.bespoke_unread} onPress={() => router.push('/(vendor)/bespoke')} />
      </Group>
      <Group title="Catalogue">
        <ListRow icon="pricetags-outline" title="Live products" value={s.products_live} onPress={() => router.push('/(vendor)/catalogue')} />
        <ListRow icon="layers-outline" title="Low stock" value={s.low_stock} tone={s.low_stock ? 'warn' : undefined} onPress={() => router.push('/(vendor)/catalogue')} />
        <ListRow icon="alert-circle-outline" title="Needs attention" value={s.quality_issues} tone={s.quality_issues ? 'danger' : undefined} onPress={() => router.push('/attention')} />
      </Group>
    </ScrollView>
  );
}
