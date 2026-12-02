import React, { useState } from 'react';
import { Alert, RefreshControl, ScrollView, Text, View, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { colors, fonts, Badge, Button, Card, ErrorRetry, Skeleton } from '@tgc/ui';
import { bespokeApi } from '../../src/api';
import { BespokeGate, wantCall, StatusBadge, budgetText, day, useFocused } from '../../src/Bespoke';
import { PAD } from '../../src/ui';

export default function BespokeDetail() {
  return <BespokeGate>{email => <Detail email={email} />}</BespokeGate>;
}

function Detail({ email }: { email: string }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const client = useQueryClient();
  const focused = useFocused();
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ['bespoke', email, id], queryFn: () => bespokeApi.get(id), enabled: focused, staleTime: 0,
    refetchInterval: query => (focused && query.state.data?.request.canClose ? 10_000 : false),
  });
  if (!q.data) return q.error ? <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} /> : <Skeleton height={90} count={3} />;
  const { request: r, makers } = q.data;
  const facts = [r.occasion, budgetText(r), r.neededBy ? `Needed by ${day(r.neededBy)}` : null].filter(Boolean);

  const cancel = async () => {
    setBusy(true);
    try { await bespokeApi.cancel(r.id); await client.invalidateQueries({ queryKey: ['bespoke'] }); }
    catch (e) { Alert.alert("Couldn't close the request", (e as Error).message); }
    finally { setBusy(false); }
  };
  const confirm = () => Alert.alert('Close this request?', 'Makers will no longer be able to chat with you about it.', [
    { text: 'Keep it', style: 'cancel' }, { text: 'Close request', style: 'destructive', onPress: cancel },
  ]);

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 12, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => { q.refetch(); }} />}>
      <Text style={s.title}>{r.title}</Text>
      <StatusBadge r={r} />
      <Text style={s.body}>{r.brief}</Text>
      {facts.length ? <Text style={s.muted}>{facts.join(' · ')}</Text> : null}
      {r.status === 'open' ? <Text style={s.note}>Waiting for makers. The first two to take your request will chat with you here.</Text> : null}
      {r.status === 'expired' ? <Text style={s.note}>No maker was able to take this on in time. You are welcome to send a new request.</Text> : null}
      {makers.map(m => (
        <Card key={m.recipientId} style={{ gap: 8 }}>
          <View style={s.row}>
            <Text style={s.maker}>{m.name}</Text>
            {m.unread ? <Badge text={`${m.unread} new`} tone="danger" /> : null}
          </View>
          <Button title="Chat" testID={`chat-${m.recipientId}`}
            onPress={() => router.push({ pathname: '/bespoke/chat', params: { id: r.id, recipient: m.recipientId, name: m.name } })} />
          {r.status === 'in_chat' ? (
            <Button title="Call" kind="ghost" testID={`call-${m.recipientId}`}
              onPress={() => { wantCall(m.recipientId); router.push({ pathname: '/bespoke/chat', params: { id: r.id, recipient: m.recipientId, name: m.name } }); }} />
          ) : null}
        </Card>
      ))}
      {r.canClose ? <Button title="Close this request" kind="ghost" loading={busy} onPress={confirm} testID="bespoke-cancel" /> : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 34, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.ink },
  muted: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  note: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink, backgroundColor: colors.sand, borderRadius: 8, padding: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  maker: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
});
