import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, fonts, formatINR, Button, Body, EmptyState, ErrorRetry, Skeleton, ReportLink } from '@tgc/ui';
import { ApiError, briefApi, Composition, LIVE, safetyApi } from '../../src/api';
import { SignInPrompt } from '../../src/live/SignInPrompt';
import { ProductTile, PAD } from '../../src/ui';
import { useAuth, useCart } from '../../src/session';

export default function Gift() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  if (!LIVE) return <EmptyState text="Briefs need the live shop. This is a demo build." action={{ label: 'Back to Home', onPress: () => router.navigate('/(tabs)'), testID: 'demo-home' }} />;
  if (!user) return <SignInPrompt text="Sign in to see your gift." />;
  return <Loaded id={id} userId={user.id} />;
}

function Loaded({ id, userId }: { id: string; userId: string }) {
  const q = useQuery({ queryKey: ['composition', userId, id], queryFn: () => briefApi.composition(id) });
  if (q.data) return <Composed gift={q.data} />;
  if (q.error instanceof ApiError && q.error.status === 404) return <EmptyState text="We couldn't find that gift." />;
  if (q.isError) return <ErrorRetry message={q.error.message} onRetry={() => { void q.refetch(); }} />;
  return <Skeleton height={160} count={3} />;
}

/** Only a priced, in-stock product without options can go straight into the cart. */
const addable = (p: Composition['items'][number]['product']) => !!p && p.priceVisible && !!p.price && !p.soldOut && !p.hasVariants;

function Composed({ gift }: { gift: Composition }) {
  const { width } = useWindowDimensions();
  const col = (width - PAD * 3) / 2;
  const cart = useCart();
  const [added, setAdded] = useState(false);
  const products = gift.items.flatMap(i => (i.product && addable(i.product) ? [i.product] : []));
  const left = gift.items.length - products.length;

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }}>
      <Text style={s.title} testID="gift-title">{gift.title}</Text>
      <Body muted style={{ marginBottom: 16 }}>{gift.summary}</Body>
      <View style={s.grid}>
        {gift.items.map((item, i) => (
          <View key={item.product?.slug ?? i} style={{ width: col, marginBottom: PAD }}>
            <Text style={s.role} numberOfLines={1}>{item.role}</Text>
            {item.product ? <ProductTile item={item.product} /> : <Body muted style={{ marginBottom: PAD }}>No longer available</Body>}
            <Text style={s.reason}>{item.reason}</Text>
          </View>
        ))}
      </View>
      <View style={s.total}>
        <Text style={s.totalLabel}>Total</Text>
        <Text style={s.totalValue} testID="gift-total">{gift.totalPaise === null ? 'On request' : formatINR(gift.totalPaise / 100)}</Text>
      </View>
      {!gift.budgetOk ? <Body muted style={{ marginBottom: 12 }}>This goes over the budget you gave.</Body> : null}
      <View style={{ gap: 10 }}>
        {added
          ? <Button title="View cart" onPress={() => router.push('/(tabs)/cart')} testID="gift-view-cart" />
          : <Button title="Add all to cart" disabled={!products.length} onPress={() => { products.forEach(p => cart.add(p, 1, { variantId: p.variantId })); setAdded(true); }} testID="gift-add-all" />}
        {left ? <Body muted>{left} {left === 1 ? 'item needs' : 'items need'} a choice or a price first, or {left === 1 ? 'is' : 'are'} unavailable, so {left === 1 ? 'it is' : 'they are'} not added. Open the item to see it.</Body> : null}
        <Button title="Ask a maker" kind="ghost" onPress={() => router.push({
          pathname: '/bespoke/new',
          params: {
            title: gift.title, brief: [gift.summary, ...gift.items.flatMap(i => (i.product ? [`${i.role}: ${i.product.name}`] : []))].filter(Boolean).join('\n'),
            budgetMax: gift.totalPaise ? String(Math.round(gift.totalPaise / 100)) : '',
          },
        })} testID="gift-ask-maker" />
      </View>
      <ReportLink onReport={(reason, note) => safetyApi.report({ targetType: 'ai_result', targetId: gift.title.slice(0, 200), reason, note })} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 30, color: colors.ink, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  role: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.ink, marginBottom: 6 },
  reason: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginTop: -8 },
  total: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderColor: colors.sand, paddingVertical: 14, marginBottom: 4 },
  totalLabel: { fontFamily: fonts.sans, fontSize: 15, color: colors.ink },
  totalValue: { fontFamily: fonts.sansMedium, fontSize: 17, color: colors.ink },
});
