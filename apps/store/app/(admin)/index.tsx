import React from 'react';
import { RefreshControl, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { Body, ErrorRetry, Group, LeadStat, ListRow, Skeleton, Title } from '@tgc/ui';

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
      <Title style={{ fontSize: 36, marginBottom: 16 }}>Admin</Title>
      <LeadStat testID="adminHome.pending" value={s.pending_products} label={s.pending_products === 1 ? 'product waiting for approval' : 'products waiting for approval'} action="Review approvals" onPress={() => router.push('/(admin)/approvals')} />
      <Group style={{ marginTop: 24 }}>
        <ListRow testID="adminHome.blockers" icon="alert-circle-outline" title="Quality blockers" value={b.isLoading ? '…' : blockers} tone={blockers ? 'danger' : undefined} onPress={() => router.push('/quality')} />
        <ListRow testID="adminHome.pdf" icon="document-text-outline" title="PDF imports to review" value={p.isLoading ? '…' : pdfReview} tone={pdfReview ? 'warn' : undefined} onPress={() => router.push('/(admin)/catalogue')} />
        <ListRow testID="adminHome.bespoke" icon="brush-outline" title="Bespoke requests" value={s.bespoke_requests} onPress={() => router.push('/admin-bespoke')} />
        <ListRow testID="adminHome.vendors" icon="storefront-outline" title="Vendors" value={s.vendors} onPress={() => router.push('/(admin)/vendors')} />
      </Group>
      {b.data?.last_send ? <Body muted style={{ marginTop: 16 }}>Last blockers email: {String(b.data.last_send.at).slice(0, 16).replace('T', ' ')} by {b.data.last_send.by}</Body> : null}
    </ScrollView>
  );
}
