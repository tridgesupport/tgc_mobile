import React from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, formatINR, Group, ListRow, radius, Skeleton } from '@tgc/ui';
import { catalogue, Card, imgSource, LIVE } from '../../src/api';
import { CollectionTile, PAD } from '../../src/ui';

/** A featured gift as a large photograph; the next one peeks in from the right. */
function Feature({ item, width }: { item: Card; width: number }) {
  return (
    <Pressable onPress={() => router.push(`/product/${item.slug}`)} style={({ pressed }) => [{ width }, pressed && { opacity: 0.85 }]} testID={`feature-${item.slug}`} accessibilityRole="link">
      <Image source={imgSource(item.image?.url)} style={[s.featurePic, { width, height: width * 1.18 }]} contentFit="cover" transition={200} />
      <View style={s.featureText}>
        <View style={{ flex: 1 }}>
          <Text style={s.featureName} numberOfLines={1}>{item.name}</Text>
          <Text style={s.featureBrand} numberOfLines={1}>{item.brand}</Text>
        </View>
        <Text style={s.featurePrice}>{item.priceVisible && item.price ? formatINR(item.price) : 'On request'}</Text>
      </View>
    </Pressable>
  );
}

export default function Home() {
  const { width } = useWindowDimensions();
  const featured = useQuery({ queryKey: ['featured'], queryFn: () => catalogue.list({ limit: 12 }) });
  const tree = useQuery({ queryKey: ['tree'], queryFn: catalogue.tree });
  // Only call these occasions when the catalogue really has an occasion root; otherwise they are categories.
  const occasionRoot = tree.data?.find(r => /occasion/i.test(r.name));
  const tiles = (occasionRoot ? occasionRoot.children : (tree.data ?? []).flatMap(r => r.children)).slice(0, 12);
  // Lead with gifts that can be bought now and have a photo.
  const gifts = (featured.data?.items ?? []).filter(i => i.image && !i.soldOut).sort((a, b) => Number(b.priceVisible && !!b.price) - Number(a.priceVisible && !!a.price)).slice(0, 6);
  const w = Math.min(width * 0.74, 340);
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
        <View style={s.top}>
          <Text style={s.brand}>The Gift Collective</Text>
          <Pressable onPress={() => router.navigate({ pathname: '/(tabs)/shop', params: { focus: '1' } })} style={s.iconBtn} testID="home-search" accessibilityRole="button" accessibilityLabel="Search the shop by name">
            <Ionicons name="search-outline" size={24} color={colors.ink} />
          </Pressable>
        </View>
        <Text style={s.hero}>Give something that feels made for them</Text>
        <Pressable style={({ pressed }) => [s.finder, pressed && { backgroundColor: colors.sand }]} onPress={() => router.push('/(tabs)/find')} testID="home-find" accessibilityRole="button" accessibilityLabel="Find a gift">
          <View style={{ flex: 1 }}>
            <Text style={s.finderTitle}>Find a gift</Text>
            <Text style={s.finderText}>Describe who it's for</Text>
          </View>
          <View style={s.go}><Ionicons name="arrow-forward" size={22} color={colors.cream} /></View>
        </Pressable>

        {featured.isLoading ? <Skeleton height={320} count={1} /> : gifts.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={w + 12} decelerationRate="fast" contentContainerStyle={s.strip} testID="home-featured">
            {gifts.map(i => <Feature key={i.slug} item={i} width={w} />)}
          </ScrollView>
        ) : null}

        {tiles.length ? (
          <>
            <View style={s.head}>
              <Text style={s.h2}>{occasionRoot ? 'Shop by occasion' : 'Shop by category'}</Text>
              <Pressable onPress={() => router.navigate('/(tabs)/shop')} hitSlop={12} accessibilityRole="link"><Text style={s.all}>See all</Text></Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
              {tiles.map(n => <CollectionTile key={n.id} node={n} width={128} ratio={1.25} />)}
            </ScrollView>
          </>
        ) : null}

        <View style={{ paddingHorizontal: PAD, marginTop: 40, gap: 16 }}>
          <Group title="More ways to give">
            {LIVE ? <ListRow testID="brief-card" icon="create-outline" title="Send us a brief" sub="A few words about them, and we'll compose a gift you can add to your cart in one tap" onPress={() => router.push('/brief')} /> : null}
            <ListRow testID="home-hamper" icon="gift-outline" title="Build your own hamper" sub="Pick 3–5 pieces within your budget" onPress={() => router.push('/hamper')} />
          </Group>
          <Pressable style={({ pressed }) => [s.bespoke, pressed && { backgroundColor: colors.inkSoft }]} onPress={() => router.push('/bespoke')} testID="home-bespoke" accessibilityRole="button">
            <Text style={s.bespokeTitle}>Something truly one of a kind?</Text>
            <Text style={s.bespokeBody}>Describe it, and our makers reply with ideas and a quote.</Text>
            <View style={s.bespokeGo}><Text style={s.bespokeGoText}>Ask for a bespoke gift</Text><Ionicons name="arrow-forward" size={18} color={colors.cream} /></View>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: PAD, paddingRight: 4, minHeight: 52 },
  brand: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  iconBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  hero: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 47, color: colors.ink, paddingHorizontal: PAD, marginTop: 12 },
  finder: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: PAD, marginTop: 20, padding: 8, paddingLeft: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: '#CFC3B3', borderRadius: radius.card },
  finderTitle: { fontFamily: fonts.sansMedium, fontSize: 17, color: colors.ink },
  finderText: { fontFamily: fonts.sans, fontSize: 15, color: colors.muted },
  go: { width: 48, height: 48, borderRadius: 8, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  strip: { paddingHorizontal: PAD, gap: 12, paddingTop: 24 },
  featurePic: { borderRadius: radius.card, backgroundColor: colors.sand },
  featureText: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 12 },
  featureName: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 26, color: colors.ink },
  featureBrand: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 2 },
  featurePrice: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 26, color: colors.ink },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: PAD, marginTop: 40, marginBottom: -8 },
  h2: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink },
  all: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.goldInk },
  bespoke: { backgroundColor: colors.ink, borderRadius: radius.card, padding: 20 },
  bespokeTitle: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: colors.cream },
  bespokeBody: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.sand, marginTop: 8 },
  bespokeGo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#4A4037' },
  bespokeGoText: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.cream },
});
