import React, { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, Button, radius } from '@tgc/ui';
import { catalogue, imgSource } from '../src/api';
import { PAD } from '../src/ui';
import { markWelcomeSeen } from '../src/welcome';

type Icon = keyof typeof Ionicons.glyphMap;
type Point = { icon: Icon; title: string; body: string };
type Page = { key: string; title: string; body: string; chips?: string[]; points?: Point[] };

/** First-run tour: what TGC is, the ways to find a gift, and where things live. Same cream, ink and gold as the app. */
const PAGES: Page[] = [
  {
    key: 'what', title: 'Thoughtful gifts from independent makers',
    body: 'The Gift Collective brings together handmade and small-batch gifts, so you can give something that feels made for them.',
    chips: ['Handmade by makers', 'Add a gift message', 'Track every order'],
  },
  {
    key: 'ways', title: 'Find the right gift your way', body: '',
    points: [
      { icon: 'gift-outline', title: 'Find', body: "Tell our gift finder who it's for. It suggests gifts and refines them with you." },
      { icon: 'grid-outline', title: 'Shop', body: 'Browse by category, search by name, and sort or filter by price.' },
      { icon: 'brush-outline', title: 'Bespoke', body: 'Describe something one of a kind and our makers reply with ideas.' },
    ],
  },
  {
    key: 'where', title: 'Everything is one tap away', body: '',
    points: [
      { icon: 'home-outline', title: 'Home', body: 'Ideas, occasions and featured gifts.' },
      { icon: 'bag-outline', title: 'Cart', body: 'What you have picked, ready for checkout.' },
      { icon: 'person-outline', title: 'Account', body: 'Orders, wishlist, addresses and updates.' },
    ],
  },
];

/** Three real gifts from the shop: one tall, two stacked. Nothing is shown until they have loaded (or offline). */
function Photos({ width, max }: { width: number; max: number }) {
  const q = useQuery({ queryKey: ['featured'], queryFn: () => catalogue.list({ limit: 12 }) });
  const pics = (q.data?.items ?? []).filter(i => i.image && !i.soldOut).slice(0, 3);
  if (pics.length < 3) return null;
  const h = Math.min(width * 0.95, max);
  const pic = (i: number, style: object) => <Image source={imgSource(pics[i].image!.url)} style={[s.photo, style]} contentFit="cover" transition={250} />;
  return (
    <View style={{ flexDirection: 'row', gap: 8, height: h, marginBottom: 24 }} accessible={false}>
      {pic(0, { flex: 1.5 })}
      <View style={{ flex: 1, gap: 8 }}>{pic(1, { flex: 1 })}{pic(2, { flex: 1 })}</View>
    </View>
  );
}

export default function Welcome() {
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const list = useRef<FlatList<Page>>(null);
  const last = page === PAGES.length - 1;

  const finish = (to?: '/(tabs)/find' | '/(tabs)/shop') => {
    markWelcomeSeen();
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
    if (to) router.navigate(to);
  };
  const next = () => list.current?.scrollToIndex({ index: page + 1 });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.cream }}>
      <View style={s.top}>
        <Text style={s.brand}>The Gift Collective</Text>
        <Pressable onPress={() => finish()} hitSlop={12} testID="welcome-skip"><Text style={s.skip}>Skip</Text></Pressable>
      </View>
      <FlatList ref={list} data={PAGES} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={p => p.key}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={e => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={{ width, paddingHorizontal: PAD * 1.5, paddingTop: 24 }} testID={`welcome-${item.key}`}>
            {item.key === 'what' ? <Photos width={width - PAD * 3} max={height * 0.38} /> : null}
            <Text style={s.title}>{item.title}</Text>
            {item.body ? <Text style={s.body}>{item.body}</Text> : null}
            {item.chips ? <View style={s.chips}>{item.chips.map(c => <View key={c} style={s.chip}><Ionicons name="checkmark" size={20} color={colors.goldInk} /><Text style={s.chipText}>{c}</Text></View>)}</View> : null}
            {item.points?.map(p => (
              <View key={p.title} style={s.point}>
                <Ionicons name={p.icon} size={26} color={colors.ink} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={s.pointTitle}>{p.title}</Text>
                  <Text style={s.pointBody}>{p.body}</Text>
                </View>
              </View>
            ))}
          </View>
        )} />
      <View style={s.bottom}>
        <View style={s.dots}>{PAGES.map((p, i) => <View key={p.key} style={[s.dot, i === page && { backgroundColor: colors.gold }]} />)}</View>
        {last ? (
          <>
            <Button title="Find a gift" onPress={() => finish('/(tabs)/find')} testID="welcome-find" />
            <Button title="Browse the shop" kind="ghost" onPress={() => finish('/(tabs)/shop')} style={{ marginTop: 10 }} testID="welcome-shop" />
          </>
        ) : <Button title="Next" onPress={next} testID="welcome-next" />}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: PAD * 1.5, paddingTop: 8 },
  brand: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  skip: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.muted },
  photo: { borderRadius: radius.control, backgroundColor: colors.sand },
  title: { fontFamily: fonts.serif, fontSize: 38, lineHeight: 45, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: colors.muted, marginTop: 14 },
  chips: { gap: 8, marginTop: 20 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  point: { flexDirection: 'row', gap: 16, marginTop: 28, alignItems: 'flex-start' },
  pointTitle: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  pointBody: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.muted, marginTop: 2 },
  bottom: { padding: PAD * 1.5, paddingBottom: PAD },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 4, marginBottom: 20 },
  dot: { width: 20, height: 3, borderRadius: 2, backgroundColor: '#D6CABA' },
});
