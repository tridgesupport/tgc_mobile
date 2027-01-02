import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useAuth, type BespokeItem } from '@tgc/core';
import { ActionButton, Badge, Body, Card, EmptyState, ErrorRetry, Row, Skeleton, Title, fonts, colors, formatINR } from '@tgc/ui';

export default function Bespoke() {
  const { user } = useAuth();
  const vid = user!.vendor_id!;
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['bespoke', vid], queryFn: () => storeApi.bespoke(vid), staleTime: 15_000 });
  const act = useMutation({
    mutationFn: ({ rid, accept }: { rid: string; accept: boolean }) =>
      accept ? storeApi.bespokeAccept(vid, rid) : storeApi.bespokeDecline(vid, rid),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['bespoke', vid] });
      qc.invalidateQueries({ queryKey: ['vendor-summary', vid] });
    },
  });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const d = q.data!;
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 10 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}
    >
      <Title style={{ fontSize: 28 }}>New requests</Title>
      {d.new.length === 0 && <EmptyState text="No new requests right now." />}
      {d.new.map((r: BespokeItem) => (
        <Card key={r.recipient_id}>
          <Body style={{ fontFamily: fonts.sansMedium }}>{r.title}</Body>
          {r.occasion ? <Body muted>{r.occasion}</Body> : null}
          {r.brief ? <Body numberOfLines={4}>{r.brief}</Body> : null}
          {r.budget_max_paise ? <Body muted>Budget up to {formatINR(Math.round(r.budget_max_paise / 100))}</Body> : null}
          <Row style={{ marginTop: 10 }}>
            <View style={{ flex: 1 }}><ActionButton title="Accept" loading={act.isPending} onPress={() => act.mutate({ rid: r.recipient_id, accept: true })} /></View>
            <View style={{ flex: 1 }}><ActionButton title="Decline" kind="ghost" disabled={act.isPending} onPress={() => act.mutate({ rid: r.recipient_id, accept: false })} /></View>
          </Row>
        </Card>
      ))}
      {act.isError && <Body style={{ color: colors.danger }}>{(act.error as Error).message}</Body>}
      <Title style={{ fontSize: 28, marginTop: 20 }}>Conversations</Title>
      {d.conversations.length === 0 && <EmptyState text="No conversations yet." />}
      {d.conversations.map((r: BespokeItem) => (
        <Card key={r.recipient_id} onPress={() => router.push({ pathname: '/bespoke/[rid]', params: { rid: r.recipient_id } })}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Body style={{ fontFamily: fonts.sansMedium }} numberOfLines={1}>{r.title}</Body>
            </View>
            {r.unread ? <Badge text={`${r.unread} new`} tone="warn" /> : null}
          </Row>
        </Card>
      ))}
    </ScrollView>
  );
}
