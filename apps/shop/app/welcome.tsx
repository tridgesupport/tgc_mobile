import React, { useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, Button } from '@tgc/ui';
import { PAD } from '../src/ui';
import { markWelcomeSeen } from '../src/welcome';

type Icon = keyof typeof Ionicons.glyphMap;
type Point = { icon: Icon; title: string; body: string };
type Page = { key: string; eyebrow: string; title: string; body: string; chips?: string[]; points?: Point[] };

/** First-run tour: what TGC is, the ways to find a gift, and where things live. Same cream, ink and gold as the app. */
const PAGES: Page[] = [
  {
    key: 'what', eyebrow: 'WELCOME', title: 'Thoughtful gifts from independent makers',
    body: 'The Gift Collective brings together handmade and small-batch gifts, so you can give something that feels made for them.',
    chips: ['Handmade by makers', 'Add a gift message', 'Track every order'],
  },
  {
    key: 'ways', eyebrow: 'THREE WAYS TO START', title: 'Find the right gift your way', body: '',
    points: [
      { icon: 'gift-outline', title: 'Find', body: "Tell our gift finder who it's for. It suggests gifts and refines them with you." },
      { icon: 'grid-outline', title: 'Shop', body: 'Browse by category, search by name, and sort or filter by price.' },
      { icon: 'brush-outline', title: 'Bespoke', body: 'Describe something one of a kind and our makers reply with ideas.' },
    ],
  },
  {
    key: 'where', eyebrow: 'FINDING YOUR WAY', title: 'Everything is one tap away', body: '',
    points: [
      { icon: 'home-outline', title: 'Home', body: 'Ideas, occasions and featured gifts.' },
      { icon: 'bag-outline', title: 'Cart', body: 'What you have picked, ready for checkout.' },
      { icon: 'person-outline', title: 'Account', body: 'Orders, wishlist, addresses and updates.' },
    ],
  },
];

export default function Welcome() {
  const { width } = useWindowDimensions();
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
        <Text style={s.brand}>THE GIFT COLLECTIVE</Text>
        <Pressable onPress={() => finish()} hitSlop={12} testID="welcome-skip"><Text style={s.skip}>Skip</Text></Pressable>
      </View>
      <FlatList ref={list} data={PAGES} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={p => p.key}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        onMomentumScrollEnd={e => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={{ width, paddingHorizontal: PAD * 1.5, paddingTop: 24 }} testID={`welcome-${item.key}`}>
            <Text style={s.eyebrow}>{item.eyebrow}</Text>
            <Text style={s.title}>{item.title}</Text>
            {item.body ? <Text style={s.body}>{item.body}</Text> : null}
            {item.chips ? <View style={s.chips}>{item.chips.map(c => <Text key={c} style={s.chip}>{c}</Text>)}</View> : null}
            {item.points?.map(p => (
              <View key={p.title} style={s.point}>
                <View style={s.icon}><Ionicons name={p.icon} size={20} color={colors.gold} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={s.pointTitle}>{p.title}</Text>
                  <Text style={s.pointBody}>{p.body}</Text>
                </View>
              </View>
            ))}
          </View>
        )} />
      <View style={s.bottom}>
        <View style={s.dots}>{PAGES.map((p, i) => <View key={p.key} style={[s.dot, i === page && { backgroundColor: colors.ink }]} />)}</View>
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
  brand: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 2, color: colors.gold },
  skip: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.muted },
  eyebrow: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 1.5, color: colors.gold },
  title: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 40, color: colors.ink, marginTop: 10 },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: colors.muted, marginTop: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 22 },
  chip: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink, backgroundColor: colors.sand, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, overflow: 'hidden' },
  point: { flexDirection: 'row', gap: 14, marginTop: 22, alignItems: 'flex-start' },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  pointTitle: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  pointBody: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.muted, marginTop: 2 },
  bottom: { padding: PAD * 1.5, paddingBottom: PAD },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 18 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sand },
});
