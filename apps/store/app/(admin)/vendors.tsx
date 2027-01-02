import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { storeApi, useDebounced, type Vendor } from '@tgc/core';
import { Badge, Body, Card, EmptyState, ErrorRetry, Row, SearchBar, Segmented, Skeleton, fonts } from '@tgc/ui';
import { FlatList } from 'react-native';

export default function Vendors() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const dq = useDebounced(search);
  const q = useQuery({ queryKey: ['vendors-all'], queryFn: () => storeApi.vendors(0), staleTime: 60_000 });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const all = q.data?.vendors ?? [];
  const statuses = ['all', ...Array.from(new Set(all.map((v) => v.status).filter(Boolean) as string[]))];
  const t = dq.trim().toLowerCase();
  const items = all.filter((v) =>
    (status === 'all' || v.status === status) && (!t || `${v.brand_name} ${v.id} ${v.contact_email}`.toLowerCase().includes(t)));
  return (
    <View style={{ flex: 1 }}>
      <SearchBar value={search} onChangeText={setSearch} placeholder="Search vendors" />
      <Segmented value={status} onChange={setStatus} options={statuses.map((s) => ({ value: s, label: s === 'all' ? 'All' : s }))} />
      <FlatList
        data={items} keyExtractor={(v) => v.id} contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled"
        refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }}
        ListEmptyComponent={<EmptyState text="No vendors." />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        renderItem={({ item }: { item: Vendor }) => (
          <Card onPress={() => router.push({ pathname: '/vendor/[id]', params: { id: item.id } })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Body style={{ fontFamily: fonts.sansMedium, flex: 1 }} numberOfLines={1}>{item.brand_name || item.id}</Body>
              {item.status ? <Badge text={item.status} tone={item.status === 'active' ? 'ok' : 'warn'} /> : null}
            </Row>
            <Body muted>{item.contact_email}</Body>
          </Card>
        )}
      />
    </View>
  );
}
