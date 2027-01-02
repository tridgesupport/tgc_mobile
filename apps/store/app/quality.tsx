import React, { useState } from 'react';
import { Alert, FlatList, RefreshControl, View } from 'react-native';
import { Stack } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, showToast } from '@tgc/core';
import { ActionButton, Badge, Body, Card, EmptyState, ErrorRetry, ProductImage, Row, Segmented, Skeleton, Title, fonts } from '@tgc/ui';

type Filter = 'blockers' | 'warnings' | 'sent';

export default function Quality() {
  const qc = useQueryClient();
  const [f, setF] = useState<Filter>('blockers');
  const b = useQuery({ queryKey: ['quality-blockers'], queryFn: storeApi.qualityBlockers, staleTime: 30_000 });
  const status = f === 'warnings' ? 'warnings' : 'blockers'; // "Sent" is a filter over the blockers list
  const l = useQuery({
    queryKey: ['quality-list', status], staleTime: 30_000,
    queryFn: () => storeApi.qualityList({ status }),
  });
  const recheck = useMutation({
    mutationFn: (id: string) => storeApi.productRecheck(id),
    onSuccess: () => { showToast('Re-check queued'); qc.invalidateQueries({ queryKey: ['quality-list'] }); },
    onError: (e: Error) => Alert.alert('Could not re-check', e.message),
  });
  const sendAll = useMutation({
    mutationFn: () => storeApi.qualitySendAll(),
    onSuccess: (r: any) => { Alert.alert('Sent to vendors', `${r?.products ?? 0} products, ${r?.vendors ?? 0} vendors`); qc.invalidateQueries({ queryKey: ['quality-blockers'] }); qc.invalidateQueries({ queryKey: ['quality-list'] }); },
    onError: (e: Error) => Alert.alert('Could not send', e.message),
  });
  const rows: any[] = (l.data?.products ?? []).filter((r: any) => (f === 'sent' ? r.sent : f === 'blockers' ? !r.sent : true));
  const s = b.data;
  const header = (
    <View>
      <Title style={{ fontSize: 22, margin: 16, marginBottom: 4 }}>Photo & listing quality</Title>
      {s && (
        <Card style={{ marginHorizontal: 16, marginBottom: 8 }}>
          <Body>{s.products} products with blockers ({s.pending} pending, {s.live} live) across {s.vendors} vendors.</Body>
          <Body muted>{s.not_sent} not sent yet · {s.sent} sent</Body>
          {(s.reasons || []).map((r: any) => <Body key={r.reason} muted>{r.label}: {r.n}</Body>)}
          {s.last_send ? <Body muted style={{ marginTop: 4 }}>Last send: {String(s.last_send.at).slice(0, 16)} by {s.last_send.by}</Body> : null}
          <ActionButton title={`Send all blockers to vendors (${s.not_sent})`} loading={sendAll.isPending} disabled={!s.not_sent}
            onPress={() => Alert.alert('Send to vendors?', `This emails vendors about ${s.not_sent} products.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Send', onPress: () => sendAll.mutate() }])} />
        </Card>
      )}
      <Segmented value={f} onChange={setF} options={[{ value: 'blockers', label: 'Blockers' }, { value: 'sent', label: 'Sent' }, { value: 'warnings', label: 'Warnings' }]} />
    </View>
  );
  if (l.isError && !l.data) return <ErrorRetry message={(l.error as Error).message} onRetry={() => l.refetch()} />;
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Quality' }} />
      <FlatList
        data={rows} keyExtractor={(r) => r.id} ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 24 }} initialNumToRender={10}
        refreshControl={<RefreshControl refreshing={l.isRefetching} onRefresh={() => { void l.refetch(); void b.refetch(); }} />}
        ListEmptyComponent={l.isLoading ? <Skeleton /> : <EmptyState text="Nothing here." />}
        renderItem={({ item }) => (
          <Card style={{ marginHorizontal: 16, marginBottom: 10 }}>
            <Row>
              <ProductImage uri={item.imagekit_optimized_url || item.imagekit_url || item.image} size={56} />
              <View style={{ flex: 1 }}>
                <Body style={{ fontFamily: fonts.sansMedium }} numberOfLines={2}>{item.title}</Body>
                <Body muted>{item.vendor_id} · {item.status}</Body>
                <Row style={{ flexWrap: 'wrap', gap: 4 }}>
                  {item.sent ? <Badge text="Sent" tone="ok" /> : null}
                  {item.approved_anyway ? <Badge text="Approved anyway" /> : null}
                </Row>
              </View>
            </Row>
            {(item.reasons?.length ? item.reasons : item.issues || []).map((r: any, i: number) => (
              <Body key={i} muted style={{ marginTop: 4 }}>• {r.label || r.admin_message || r.code}{r.detail ? `: ${r.detail}` : ''}</Body>
            ))}
            <ActionButton title="Re-check" kind="ghost" loading={recheck.isPending && recheck.variables === item.id} onPress={() => recheck.mutate(item.id)} />
          </Card>
        )}
      />
    </View>
  );
}
