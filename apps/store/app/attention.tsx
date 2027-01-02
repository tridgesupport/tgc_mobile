import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useAuth, type QualityProduct } from '@tgc/core';
import { ActionButton, Badge, Body, Card, EmptyState, ErrorRetry, Input, ProductImage, Row, Skeleton, fonts } from '@tgc/ui';

function Item({ p, vid }: { p: QualityProduct; vid: string }) {
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const m = useMutation({
    mutationFn: async (action: 'fixed_recheck' | 'keep_as_is') => {
      if (action === 'keep_as_is' && note.trim().length < 3) throw new Error('Add a short note explaining why you are keeping it as is.');
      return storeApi.qualityResponse(vid, p.id, { action, note: note.trim() || undefined });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['quality', vid] });
      qc.invalidateQueries({ queryKey: ['vendor-summary', vid] });
    },
  });
  return (
    <Card>
      <Row>
        <ProductImage uri={p.image} />
        <View style={{ flex: 1 }}>
          <Body style={{ fontFamily: fonts.sansMedium }}>{p.title}</Body>
          {p.rechecking && <Badge text="Rechecking" tone="warn" />}
        </View>
      </Row>
      {p.reasons.map((r, i) => (
        <View key={i} style={{ marginTop: 8 }}>
          <Body style={{ fontFamily: fonts.sansMedium }}>{r.label}</Body>
          <Body muted>{r.detail}</Body>
          {r.fix ? <Body>Fix: {r.fix}</Body> : null}
        </View>
      ))}
      {p.your_last_response && (
        <Body muted style={{ marginTop: 8 }}>
          You replied: {p.your_last_response.action === 'fixed_recheck' ? 'fixed' : 'keep as is'}
        </Body>
      )}
      <Input placeholder="Note (required for Keep as is)" value={note} onChangeText={setNote} style={{ marginTop: 10 }} />
      <Row>
        <ActionButton title="I fixed it" style={{ flex: 1 }} loading={m.isPending} onPress={() => m.mutate('fixed_recheck')} />
        <ActionButton title="Keep as is" kind="ghost" style={{ flex: 1 }} disabled={m.isPending} onPress={() => m.mutate('keep_as_is')} />
      </Row>
      {m.isError && <Body style={{ color: '#A63D2F' }}>{(m.error as Error).message}</Body>}
    </Card>
  );
}

export default function Attention() {
  const { user } = useAuth();
  const vid = user!.vendor_id!;
  const q = useQuery({ queryKey: ['quality', vid], queryFn: () => storeApi.qualityIssues(vid), staleTime: 30_000 });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled">
      {q.data!.products.length === 0
        ? <EmptyState text="Nothing needs your attention." />
        : q.data!.products.map((p) => <Item key={p.id} p={p} vid={vid} />)}
    </ScrollView>
  );
}
