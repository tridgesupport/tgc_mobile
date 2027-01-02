import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { colors, fonts, Button, ErrorRetry, Skeleton, formatINR, ReportLink, radius } from '@tgc/ui';
import { hamperApi, imgSource, safetyApi } from '../../src/api';
import { pictureProblem } from '../../src/AiHampers';
import { PAD } from '../../src/ui';
import { useAuth } from '../../src/session';

export default function AiHamperScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { data: h, error, refetch } = useQuery({
    queryKey: ['hamper', user?.email, id],
    queryFn: () => hamperApi.get(id),
    enabled: !!user,
    refetchInterval: q => (q.state.data?.status === 'generating' ? 4000 : false),
  });
  if (!user) return <Text style={[s.muted, { padding: PAD }]}>Please sign in to see this hamper.</Text>;
  if (!h) return <View style={{ padding: PAD }}>{error ? <ErrorRetry message={(error as Error).message} onRetry={() => refetch()} /> : <Skeleton height={220} count={2} />}</View>;
  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }}>
      {h.image ? <Image source={imgSource(h.image)} style={s.pic} contentFit="contain" testID="ai-hamper-image" /> : (
        <View style={[s.pic, s.wait]}><Text style={s.muted}>{h.status === 'generating' ? 'Your picture is still being made.' : pictureProblem(h)}</Text></View>
      )}
      <Text style={s.title}>{h.title}</Text>
      {h.totalInr ? <Text style={s.total}>{formatINR(h.totalInr)}</Text> : null}
      <Text style={s.muted}>{h.description}</Text>
      {h.canBuy ? <AddToCart key={h.id} id={h.id} /> : null}
      <Text style={s.h}>What is inside</Text>
      {h.items.map(i => (
        <Pressable key={i.id} style={s.row} disabled={!i.slug} onPress={() => router.push(`/product/${i.slug}`)} testID={`item-${i.slug ?? i.id}`}>
          {i.imageUrl ? <Image source={imgSource(i.imageUrl)} style={s.thumb} contentFit="cover" /> : null}
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{i.name}</Text>
            {i.brand ? <Text style={s.brand}>{i.brand}</Text> : null}
            {i.slug ? <Text style={s.view}>View product</Text> : null}
          </View>
          {i.priceInr ? <Text style={s.name}>{formatINR(i.priceInr)}</Text> : null}
        </Pressable>
      ))}
      {h.caption ? <Text style={s.caption}>{h.caption}</Text> : null}
      <ReportLink onReport={(reason, note) => safetyApi.report({ targetType: 'ai_hamper', targetId: String(id), reason, note })} />
    </ScrollView>
  );
}

function AddToCart({ id }: { id: string }) {
  const client = useQueryClient();
  const [state, setState] = useState<'idle' | 'busy' | 'added'>('idle');
  const [error, setError] = useState('');
  const add = async () => {
    setState('busy'); setError('');
    try {
      await hamperApi.addToCart(id);
      await client.invalidateQueries({ queryKey: ['cart'] });
      setState('added');
    } catch (e) { setError((e as Error).message); setState('idle'); }
  };
  return (
    <View style={{ marginTop: 16, gap: 8 }}>
      {state === 'added'
        ? <Button title="Added — view cart" onPress={() => router.push('/(tabs)/cart')} testID="hamper-view-cart" />
        : <Button title="Add hamper to cart" loading={state === 'busy'} onPress={add} testID="hamper-add-cart" />}
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  error: { fontFamily: fonts.sans, fontSize: 14, color: colors.danger },
  pic: { width: '100%', aspectRatio: 1, borderRadius: radius.control, backgroundColor: colors.sand },
  wait: { alignItems: 'center', justifyContent: 'center', padding: 20 },
  title: { fontFamily: fonts.serif, fontSize: 32, color: colors.ink, marginTop: 16 },
  total: { fontFamily: fonts.serif, fontSize: 24, color: colors.goldInk, marginTop: 4 },
  muted: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 8 },
  h: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink, marginTop: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  thumb: { width: 64, height: 64, borderRadius: radius.control, backgroundColor: colors.sand },
  name: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  brand: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 2 },
  view: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink, marginTop: 4 },
  caption: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 16 },
});
