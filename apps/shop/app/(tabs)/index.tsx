import React from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, Button, Skeleton } from '@tgc/ui';
import { catalogue, img, LIVE } from '../../src/api';
import { PAD, ProductTile } from '../../src/ui';
import { BriefCard } from '../../src/BriefCard';

export default function Home() {
  const featured = useQuery({ queryKey: ['featured'], queryFn: () => catalogue.list({ limit: 6 }) });
  const tree = useQuery({ queryKey: ['tree'], queryFn: catalogue.tree });
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }}>
        <Text style={s.brand}>THE GIFT COLLECTIVE</Text>
        <Text style={s.hero}>Give something that feels made for them</Text>
        <Pressable style={s.search} onPress={() => router.push('/(tabs)/find')} testID="home-find">
          <Ionicons name="sparkles-outline" size={18} color={colors.gold} />
          <Text style={s.searchText}>Tell us who it's for…</Text>
        </Pressable>
        <Button title="Find a gift" onPress={() => router.push('/(tabs)/find')} style={{ marginTop: 12 }} />

        {LIVE ? <BriefCard /> : null}

        <Text style={s.h2}>Shop by occasion</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {(tree.data ?? []).flatMap(r => r.children).slice(0, 12).map(n => (
            <Pressable key={n.id} style={s.pill} onPress={() => router.push(`/collection/${n.path}`)}><Text style={s.pillText}>{n.name}</Text></Pressable>
          ))}
        </ScrollView>

        <Text style={s.h2}>Featured</Text>
        {featured.isLoading ? <Skeleton height={220} count={2} /> : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            {featured.data?.items.map(i => <ProductTile key={i.slug} item={i} />)}
          </View>
        )}
        <Pressable style={s.card} onPress={() => router.push('/hamper')} testID="home-hamper">
          <Text style={s.cardTitle}>Build your own hamper</Text>
          <Text style={s.cardBody}>Pick 3–5 pieces within your budget.</Text>
        </Pressable>
        <Pressable style={s.card} onPress={() => router.push('/bespoke')} testID="home-bespoke">
          <Text style={s.cardTitle}>Something truly one of a kind?</Text>
          <Text style={s.cardBody}>Ask our makers for a bespoke piece, made just for them.</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  brand: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 2, color: colors.gold },
  hero: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 40, color: colors.ink, marginTop: 8 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 20, padding: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.sand, borderRadius: 4 },
  searchText: { fontFamily: fonts.sans, color: colors.muted, fontSize: 15 },
  h2: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink, marginTop: 28, marginBottom: 12 },
  pill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.sand },
  pillText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
  card: { marginTop: 12, padding: 20, backgroundColor: colors.sand, borderRadius: 4 },
  cardTitle: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  cardBody: { fontFamily: fonts.sans, color: colors.muted, marginTop: 6 },
});
