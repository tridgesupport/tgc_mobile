import React from 'react';
import { RefreshControl, ScrollView, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, fonts, Button, Card, EmptyState, ErrorRetry, Skeleton } from '@tgc/ui';
import { bespokeApi } from '../../src/api';
import { BespokeGate, StatusBadge, budgetText, day, useFocused } from '../../src/Bespoke';
import { PAD } from '../../src/ui';

export default function BespokeList() {
  return <BespokeGate>{email => <Requests email={email} />}</BespokeGate>;
}

function Requests({ email }: { email: string }) {
  const focused = useFocused();
  const list = useQuery({ queryKey: ['bespoke', email], queryFn: bespokeApi.list, enabled: focused, staleTime: 0 });
  return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 12, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={false} onRefresh={() => { list.refetch(); }} />}>
      <Text style={s.muted}>Every maker sees your brief. The first two to take it chat with you here.</Text>
      <Button title="New request" onPress={() => router.push('/bespoke/new')} testID="bespoke-new" />
      {list.data ? (list.data.length ? list.data.map(r => (
        <Card key={r.id} onPress={() => router.push(`/bespoke/${r.id}`)} style={{ gap: 6 }} testID={`bespoke-${r.id}`}>
          <Text style={s.title}>{r.title}</Text>
          <Text style={s.muted}>{[budgetText(r), r.neededBy ? `Needed by ${day(r.neededBy)}` : null].filter(Boolean).join(' · ') || `Sent ${day(r.createdAt)}`}</Text>
          <StatusBadge r={r} />
        </Card>
      )) : <EmptyState text="No requests yet. Describe what you have in mind and makers who take it will chat with you here." action={{ label: 'Find a gift instead', onPress: () => router.navigate('/(tabs)/find'), testID: 'bespoke-empty-find' }} />)
        : list.error ? <ErrorRetry message={(list.error as Error).message} onRetry={() => list.refetch()} />
        : <Skeleton height={90} count={3} />}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  muted: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14 },
});
