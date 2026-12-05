import React from 'react';
import { FlatList, Pressable, Text, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, Badge, EmptyState, ErrorRetry, Skeleton, formatINR } from '@tgc/ui';
import { PAD } from '../ui';
import { useAuth } from '../session';
import { useOrders } from './queries';
import { SignInPrompt } from './SignInPrompt';
import { STATUS_LABEL, orderDate, orderRef, orderTitle, orderTone } from './orderText';

export default function LiveOrders() {
  const { user } = useAuth();
  const q = useOrders();
  if (!user) return <SignInPrompt text="Sign in to see your orders." />;
  if (q.isPending) return <Skeleton height={90} />;
  if (!q.data) return <ErrorRetry message={q.error?.message} onRetry={() => q.refetch()} />;
  return (
    <FlatList data={q.data} keyExtractor={o => o.id} contentContainerStyle={{ padding: PAD, gap: 12 }}
      refreshing={q.isRefetching} onRefresh={() => q.refetch()}
      ListEmptyComponent={<EmptyState text="No orders yet. Gifts you buy will show here with their delivery status." action={{ label: 'Browse the shop', onPress: () => router.navigate('/(tabs)/shop'), testID: 'orders-empty-shop' }} />}
      renderItem={({ item: o }) => (
        <Pressable style={s.card} onPress={() => router.push(`/order/${o.id}`)} testID={`order-${o.id}`}>
          <View style={s.row}><Text style={s.id}>{orderRef(o.id)}</Text><Badge text={STATUS_LABEL[o.status] ?? o.status} tone={orderTone(o.status)} /></View>
          <Text style={s.m} numberOfLines={1}>{orderTitle(o)}</Text>
          <Text style={s.m}>{orderDate(o.submittedAt)}</Text>
          {o.totalAmount ? <Text style={s.total}>{formatINR(o.totalAmount)}</Text> : null}
        </Pressable>
      )} />
  );
}

const s = StyleSheet.create({
  card: { padding: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.sand, borderRadius: 4, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  id: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  m: { fontFamily: fonts.sans, color: colors.muted, fontSize: 13 },
  total: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
});
