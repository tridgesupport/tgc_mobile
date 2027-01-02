import React from 'react';
import { FlatList, Pressable, Text, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, Badge, EmptyState, ErrorRetry, Skeleton, formatINR, radius } from '@tgc/ui';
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
          <Text style={s.id} numberOfLines={2}>{orderTitle(o)}</Text>
          <Text style={s.m}>{orderRef(o.id)} · {orderDate(o.submittedAt)}</Text>
          <View style={[s.row, s.end]}><Badge text={STATUS_LABEL[o.status] ?? o.status} tone={orderTone(o.status)} />{o.totalAmount ? <Text style={s.total}>{formatINR(o.totalAmount)}</Text> : null}</View>
        </Pressable>
      )} />
  );
}

const s = StyleSheet.create({
  card: { padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  end: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  id: { fontFamily: fonts.sansMedium, fontSize: 17, lineHeight: 22, color: colors.ink },
  m: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14 },
  total: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
});
