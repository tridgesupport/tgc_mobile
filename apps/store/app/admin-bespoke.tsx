import React from 'react';
import { Alert, RefreshControl, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { storeApi } from '@tgc/core';
import { ActionButton, Badge, Body, Card, EmptyState, ErrorRetry, Row, Skeleton, fonts } from '@tgc/ui';

export default function AdminBespoke() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['admin-bespoke'], queryFn: storeApi.adminBespoke, staleTime: 30_000 });
  const resend = useMutation({
    mutationFn: (id: string) => storeApi.adminBespokeResend(id),
    onSuccess: (r: any) => { Alert.alert('Resent', `Sent: ${r?.sent?.length ?? 0}, failed: ${r?.failed?.length ?? 0}`); qc.invalidateQueries({ queryKey: ['admin-bespoke'] }); },
    onError: (e: Error) => Alert.alert('Could not resend', e.message),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  return (
    <>
    <Stack.Screen options={{ title: 'Bespoke requests' }} />
    <FlashList
      data={q.data!.requests} keyExtractor={(r: any) => r.id} contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}
      ListEmptyComponent={<EmptyState text="No bespoke requests." />}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item }: { item: any }) => (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontFamily: fonts.sansMedium, flex: 1 }} numberOfLines={1}>{item.title}</Body>
            <Badge text={item.status} />
          </Row>
          <Body muted>{item.user_email} · invited {item.invited}, emailed {item.emailed}</Body>
          {item.invited > item.emailed && (
            <ActionButton title="Resend emails" kind="ghost" style={{ marginTop: 8 }} loading={resend.isPending && resend.variables === item.id} onPress={() => resend.mutate(item.id)} />
          )}
        </Card>
      )}
    />
    </>
  );
}
