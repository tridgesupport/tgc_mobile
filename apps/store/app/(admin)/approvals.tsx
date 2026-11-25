import React, { useState } from 'react';
import { Alert, Linking, RefreshControl, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PAGE, storeApi, type Product } from '@tgc/core';
import { Badge, Body, Button, Card, EmptyState, ErrorRetry, Input, ProductImage, Row, Skeleton, formatINR } from '@tgc/ui';

const PORTAL_URL = process.env.EXPO_PUBLIC_PORTAL_URL || 'https://vendor.thegiftcollective.in';

function Item({ p }: { p: Product }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const done = () => { qc.invalidateQueries({ queryKey: ['pending'] }); qc.invalidateQueries({ queryKey: ['admin-summary'] }); };
  const approve = useMutation({
    mutationFn: () => storeApi.approveAnyway(p.id, reason.trim()), onSuccess: done,
    onError: (e: Error) => Alert.alert('Could not approve', e.message),
  });
  const reject = useMutation({
    mutationFn: () => storeApi.rejectProduct(p.id), onSuccess: done,
    onError: (e: Error) => Alert.alert('Could not reject', e.message),
  });
  const confirmReject = () => Alert.alert('Reject product?', p.title ?? '', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Reject', style: 'destructive', onPress: () => reject.mutate() },
  ]);
  return (
    <Card>
      <Row>
        <ProductImage uri={p.imagekit_optimized_url || p.imagekit_url} size={64} />
        <View style={{ flex: 1 }}>
          <Body style={{ fontWeight: '600' }} numberOfLines={2}>{p.title}</Body>
          <Body muted>{p.vendor_brand_name || p.vendor_id} · {formatINR(p.vendor_price)}</Body>
          <Badge text="Pending" tone="warn" />
        </View>
      </Row>
      <Row style={{ marginTop: 10 }}>
        <Button title="Reject" kind="ghost" style={{ flex: 1 }} loading={reject.isPending} onPress={confirmReject} />
        <Button title="Approve anyway" style={{ flex: 1 }} onPress={() => setOpen(!open)} />
      </Row>
      {open && (
        <View style={{ marginTop: 10 }}>
          <Input placeholder="Reason for approving (required)" value={reason} onChangeText={setReason} multiline />
          <Button title="Confirm approve" loading={approve.isPending} disabled={reason.trim().length < 3} onPress={() => approve.mutate()} />
        </View>
      )}
      <Button title="Open in portal (full approval)" kind="ghost" style={{ marginTop: 8 }} onPress={() => Linking.openURL(`${PORTAL_URL}/admin`)} />
    </Card>
  );
}

export default function Approvals() {
  const q = useInfiniteQuery({
    queryKey: ['pending'], staleTime: 15_000, initialPageParam: 0,
    queryFn: ({ pageParam }) => storeApi.pending(pageParam),
    getNextPageParam: (last, all) => (last.products.length < PAGE ? undefined : all.length * PAGE),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const items = q.data?.pages.flatMap((p) => p.products) ?? [];
  return (
    <FlashList
      data={items} keyExtractor={(p) => p.id} contentContainerStyle={{ padding: 16 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { void q.refetch(); }} />}
      onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
      ListEmptyComponent={<EmptyState text="Nothing waiting for approval." />}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item }: { item: Product }) => <Item p={item} />}
    />
  );
}
