import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { Body, ErrorRetry, Skeleton, Tile, Title } from '@tgc/ui';

export default function AdminHome() {
  const router = useRouter();
  const q = useQuery({ queryKey: ['admin-summary'], queryFn: storeApi.adminSummary, staleTime: 30_000 });
  const b = useQuery({ queryKey: ['quality-blockers'], queryFn: storeApi.qualityBlockers, staleTime: 60_000 });
  const p = useQuery({ queryKey: ['pdf-imports', 'needs_review'], queryFn: () => storeApi.pdfImports('needs_review'), staleTime: 60_000 });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const s = q.data!;
  const blockers = b.data?.products ?? 0;
  const pdfReview = p.data?.items?.length ?? 0;
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); void b.refetch(); void p.refetch(); }} />}
    >
      <Title style={{ marginBottom: 12 }}>Admin</Title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Tile testID="adminHome.pending" label="Pending approvals" value={s.pending_products} tone={s.pending_products ? 'warn' : undefined} onPress={() => router.push('/(admin)/approvals')} />
        <Tile testID="adminHome.blockers" label="Quality blockers" value={b.isLoading ? '…' : blockers} tone={blockers ? 'danger' : undefined} onPress={() => router.push('/quality')} />
        <Tile testID="adminHome.pdf" label="PDF imports to review" value={p.isLoading ? '…' : pdfReview} tone={pdfReview ? 'warn' : undefined} onPress={() => router.push('/(admin)/catalogue')} />
        <Tile testID="adminHome.vendors" label="Vendors" value={s.vendors} onPress={() => router.push('/(admin)/vendors')} />
        <Tile testID="adminHome.bespoke" label="Bespoke requests" value={s.bespoke_requests} onPress={() => router.push('/admin-bespoke')} />
      </View>
      {b.data?.last_send ? <Body muted style={{ marginTop: 16 }}>Last blockers email: {String(b.data.last_send.at).slice(0, 16).replace('T', ' ')} by {b.data.last_send.by}</Body> : null}
    </ScrollView>
  );
}
