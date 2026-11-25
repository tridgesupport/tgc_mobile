import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { ErrorRetry, Skeleton, Tile, Title } from '@tgc/ui';

export default function AdminHome() {
  const router = useRouter();
  const q = useQuery({ queryKey: ['admin-summary'], queryFn: storeApi.adminSummary, staleTime: 30_000 });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const s = q.data!;
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}
    >
      <Title style={{ marginBottom: 12 }}>Admin</Title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Tile label="Pending approvals" value={s.pending_products} tone={s.pending_products ? 'warn' : undefined} onPress={() => router.push('/(admin)/approvals')} />
        <Tile label="Vendors" value={s.vendors} onPress={() => router.push('/(admin)/vendors')} />
        <Tile label="Bespoke requests" value={s.bespoke_requests} onPress={() => router.push('/(admin)/bespoke')} />
      </View>
    </ScrollView>
  );
}
