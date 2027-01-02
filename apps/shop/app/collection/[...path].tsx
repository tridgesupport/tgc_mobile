import React, { useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import { useInfiniteQuery, useQuery, keepPreviousData } from '@tanstack/react-query';
import { FlashList } from '@shopify/flash-list';
import { colors, fonts, EmptyState, SearchBar, ErrorRetry, radius } from '@tgc/ui';
import { catalogue, CatalogueSort, PriceRange, TreeNode } from '../../src/api';
import { CollectionTile, PAD, ProductTile, TileSkeleton } from '../../src/ui';

const PAGE = 24;
const SORTS: { value: CatalogueSort; label: string }[] = [
  { value: 'selection', label: 'Our selection' }, { value: 'low', label: 'Price: low to high' },
  { value: 'high', label: 'Price: high to low' }, { value: 'name', label: 'Name' },
];
const PRICES: { value: PriceRange; label: string }[] = [
  { value: '0-2500', label: '₹0 – ₹2,500' }, { value: '2500-5000', label: '₹2,500 – ₹5,000' },
  { value: '5000-10000', label: '₹5,000 – ₹10,000' }, { value: '10000-20000', label: '₹10,000 – ₹20,000' },
  { value: '20000+', label: '₹20,000+' },
];
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
const find = (nodes: TreeNode[], path: string): TreeNode | null => {
  for (const n of nodes) { if (n.path === path) return n; const h = find(n.children, path); if (h) return h; }
  return null;
};

export default function Collection() {
  const { path: p } = useLocalSearchParams<{ path: string[] | string }>();
  const path = Array.isArray(p) ? p.join('/') : p;
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<CatalogueSort>('selection');
  const [brands, setBrands] = useState<string[]>([]);
  const [prices, setPrices] = useState<PriceRange[]>([]);
  const [open, setOpen] = useState<'sort' | 'brand' | 'price' | null>(null);
  const tree = useQuery({ queryKey: ['tree'], queryFn: catalogue.tree });
  const node = tree.data ? find(tree.data, path) : null;
  const list = useInfiniteQuery({
    queryKey: ['list', path, q, sort, brands, prices], initialPageParam: 0,
    queryFn: ({ pageParam }) => catalogue.list({ path, q, sort, brands, prices, offset: pageParam, limit: PAGE }),
    getNextPageParam: (last, all) => { const n = all.reduce((a, x) => a + x.items.length, 0); return n < last.total ? n : undefined; },
    placeholderData: keepPreviousData,
  });
  const items = list.data?.pages.flatMap(x => x.items) ?? [];
  const first = list.data?.pages[0];
  const filtering = brands.length + prices.length > 0;
  const pill = (key: string, label: string, on: boolean, onPress: () => void) => (
    <Pressable key={key} style={[s.pill, on && s.on]} onPress={onPress} accessibilityRole="button" testID={`filter-${key}`} accessibilityState={{ selected: on }}>
      <Text style={[s.pillText, on && { color: colors.cream }]}>{label}</Text>
    </Pressable>
  );
  const menu = (key: 'sort' | 'brand' | 'price', label: string, on: boolean) => (
    <Pressable style={[s.menu, on && s.on]} onPress={() => setOpen(open === key ? null : key)} testID={`filter-${key}`} accessibilityRole="button" accessibilityState={{ expanded: open === key }}>
      <Text style={[s.pillText, on && { color: colors.cream }]}>{label}</Text>
      <Ionicons name={open === key ? 'chevron-up' : 'chevron-down'} size={16} color={on ? colors.cream : colors.ink} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: node?.name || 'Shop' }} />
      <FlashList
        data={items} numColumns={2} keyExtractor={i => i.slug}
        contentContainerStyle={{ padding: PAD }}
        renderItem={({ item, index }) => <View style={index % 2 ? { alignItems: 'flex-end' } : undefined}><ProductTile item={item} /></View>}
        onEndReached={() => list.hasNextPage && list.fetchNextPage()} onEndReachedThreshold={0.6}
        ListHeaderComponent={
          <View style={{ marginBottom: 20 }}>
            <View style={{ marginHorizontal: -PAD }}>
              <SearchBar value={q} onChangeText={setQ} placeholder="Search this collection" />
            </View>
            {node?.children.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.strip}>
                {node.children.map(c => <CollectionTile key={c.id} node={c} width={104} />)}
              </ScrollView>
            ) : null}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.strip} keyboardShouldPersistTaps="handled">
              {menu('sort', SORTS.find(o => o.value === sort)!.label, false)}
              {menu('brand', `Brand${brands.length ? ` (${brands.length})` : ''}`, brands.length > 0)}
              {menu('price', `Price${prices.length ? ` (${prices.length})` : ''}`, prices.length > 0)}
            </ScrollView>
            {open === 'sort' ? <View style={s.pills}>{SORTS.map(o => pill(`sort-${o.value}`, o.label, sort === o.value, () => { setSort(o.value); setOpen(null); }))}</View> : null}
            {open === 'brand' ? <View style={s.pills}>{(first?.brands ?? []).map(b => pill(`brand-${b}`, b, brands.includes(b), () => setBrands(toggle(brands, b))))}</View> : null}
            {open === 'price' ? <View style={s.pills}>{PRICES.map(r => pill(`price-${r.value}`, r.label, prices.includes(r.value), () => setPrices(toggle(prices, r.value))))}</View> : null}
            {filtering && first ? (
              <View style={s.summary}>
                <Text style={s.count}>{first.total} of {first.all} products</Text>
                <Pressable hitSlop={8} onPress={() => { setBrands([]); setPrices([]); }} testID="filter-clear"><Text style={s.clear}>Clear all</Text></Pressable>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={list.isLoading ? <TileSkeleton />
          : list.error ? <ErrorRetry message={(list.error as Error).message} onRetry={list.refetch} />
          : filtering || q
            ? <EmptyState text="No products match the selected filters." action={{ label: 'Clear filters', onPress: () => { setBrands([]); setPrices([]); setQ(''); }, testID: 'collection-empty-clear' }} />
            : <EmptyState text="No gifts here yet." action={{ label: 'Find a gift', onPress: () => router.navigate('/(tabs)/find'), testID: 'collection-empty-find' }}
                secondary={{ label: 'Browse the shop', onPress: () => router.navigate('/(tabs)/shop') }} />}
      />
    </View>
  );
}

const s = StyleSheet.create({
  bleed: { marginHorizontal: -PAD },
  strip: { paddingHorizontal: PAD, gap: 8, paddingTop: 16 },
  menu: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: radius.control, borderWidth: 1, borderColor: '#CFC3B3', backgroundColor: colors.card },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pill: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.sand },
  on: { backgroundColor: colors.ink },
  summary: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 },
  count: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  clear: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink, textDecorationLine: 'underline' },
  pillText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
});
