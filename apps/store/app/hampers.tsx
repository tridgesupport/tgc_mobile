import React, { useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import { Stack } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { ActionButton, Badge, Body, Card, EmptyState, ErrorRetry, Input, ProductImage, Row, Segmented, Sheet, Skeleton, fonts } from '@tgc/ui';

function Hampers() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['hampers'], queryFn: storeApi.hampers, staleTime: 30_000 });
  const vis = useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: string }) => storeApi.hamperVisibility(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hampers'] }), onError: (e: Error) => Alert.alert('Could not change', e.message),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  return (
    <FlatList
      data={q.data?.hampers ?? []} keyExtractor={(h: any) => String(h.id)} contentContainerStyle={{ padding: 16 }}
      refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }}
      ListEmptyComponent={<EmptyState text="No hampers." />} ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item: h }: { item: any }) => (
        <Card>
          <Row>
            <ProductImage uri={h.image_url || h.image || h.picture_url} size={56} />
            <View style={{ flex: 1 }}>
              <Body style={{ fontFamily: fonts.sansMedium }} numberOfLines={2}>{h.title || h.name}</Body>
              <Badge text={h.status} tone={h.status === 'live' ? 'ok' : 'neutral'} />
            </View>
          </Row>
          <ActionButton title={h.status === 'live' ? 'Hide' : 'Show'} kind="ghost" loading={vis.isPending && vis.variables?.id === h.id}
            onPress={() => vis.mutate({ id: h.id, status: h.status === 'live' ? 'hidden' : 'live' })} />
        </Card>
      )}
    />
  );
}

function Images() {
  const qc = useQueryClient();
  const stats = useQuery({ queryKey: ['hamper-image-stats'], queryFn: storeApi.hamperImageStats, staleTime: 60_000 });
  const list = useQuery({ queryKey: ['hamper-images'], queryFn: () => storeApi.hamperImages({ limit: 60 }), staleTime: 60_000 });
  const [open, setOpen] = useState<any | null>(null);
  const [note, setNote] = useState('');
  const review = useMutation({
    mutationFn: (flag: string) => storeApi.hamperImageReview(open.id, flag, note),
    onSuccess: () => { setOpen(null); setNote(''); qc.invalidateQueries({ queryKey: ['hamper-images'] }); }, onError: (e: Error) => Alert.alert('Could not save', e.message),
  });
  if (list.isLoading) return <Skeleton />;
  if (list.isError && !list.data) return <ErrorRetry message={(list.error as Error).message} onRetry={() => list.refetch()} />;
  const items: any[] = list.data?.items ?? list.data?.images ?? [];
  return (
    <View style={{ flex: 1 }}>
      {stats.data ? (
        <Card style={{ margin: 16, marginBottom: 0 }}>
          {Object.entries(stats.data).filter(([, v]) => typeof v !== 'object').map(([k, v]) => <Body key={k} muted>{k.replace(/_/g, ' ')}: {String(v)}</Body>)}
        </Card>
      ) : null}
      <FlatList
        data={items} keyExtractor={(x) => String(x.id)} numColumns={3} contentContainerStyle={{ padding: 12 }}
        ListEmptyComponent={<EmptyState text="No hamper images." />}
        renderItem={({ item }) => (
          <View style={{ flex: 1 / 3, padding: 4 }}>
            <ProductImage uri={item.url || item.image_url || item.picture_url} size={100} />
            {item.review_flag ? <Badge text={item.review_flag} tone="warn" /> : null}
            <ActionButton title="Review" kind="ghost" allowReadOnly onPress={() => { setOpen(item); setNote(item.review_note || ''); }} />
          </View>
        )}
      />
      <Sheet visible={!!open} onClose={() => setOpen(null)} title="Review image">
        <Input label="Note" value={note} onChangeText={setNote} multiline />
        <Row>
          <View style={{ flex: 1 }}><ActionButton title="Good" onPress={() => review.mutate('good')} loading={review.isPending} /></View>
          <View style={{ flex: 1 }}><ActionButton title="Bad" kind="danger" onPress={() => review.mutate('bad')} loading={review.isPending} /></View>
        </Row>
      </Sheet>
    </View>
  );
}

export default function HampersScreen() {
  const [tab, setTab] = useState<'hampers' | 'images'>('hampers');
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Hampers' }} />
      <Segmented value={tab} onChange={setTab} options={[{ value: 'hampers', label: 'Hampers' }, { value: 'images', label: 'Images' }]} />
      {tab === 'hampers' ? <Hampers /> : <Images />}
    </View>
  );
}
