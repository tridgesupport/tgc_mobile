import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { FlashList } from '@shopify/flash-list';
import { colors, fonts, EmptyState, Skeleton, SearchBar, Segmented } from '@tgc/ui';
import { catalogue, TreeNode } from '../../src/api';
import { PAD, ProductTile } from '../../src/ui';

const PAGE = 24;
const find = (nodes: TreeNode[], path: string): TreeNode | null => {
  for (const n of nodes) { if (n.path === path) return n; const h = find(n.children, path); if (h) return h; }
  return null;
};

export default function Collection() {
  const { path: p } = useLocalSearchParams<{ path: string[] | string }>();
  const path = Array.isArray(p) ? p.join('/') : p;
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'featured' | 'low' | 'high'>('featured');
  const [brand, setBrand] = useState('');
  const tree = useQuery({ queryKey: ['tree'], queryFn: catalogue.tree });
  const node = tree.data ? find(tree.data, path) : null;
  const list = useInfiniteQuery({
    queryKey: ['list', path, q, sort, brand], initialPageParam: 0,
    queryFn: ({ pageParam }) => (catalogue.list as (p: object) => ReturnType<typeof catalogue.list>)({ path, q, sort, brand: brand || undefined, offset: pageParam, limit: PAGE }),
    getNextPageParam: (last, all) => { const n = all.reduce((a, x) => a + x.items.length, 0); return n < last.total ? n : undefined; },
  });
  const items = list.data?.pages.flatMap(x => x.items) ?? [];
  const brands = (list.data?.pages[0] as { brands?: string[] } | undefined)?.brands ?? [];
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: node?.name ?? '' }} />
      <FlashList
        data={items} numColumns={2} keyExtractor={i => i.slug}
        contentContainerStyle={{ padding: PAD }}
        renderItem={({ item }) => <ProductTile item={item} />}
        onEndReached={() => list.hasNextPage && list.fetchNextPage()} onEndReachedThreshold={0.6}
        ListHeaderComponent={
          <View style={{ marginBottom: 12 }}>
            <SearchBar value={q} onChangeText={setQ} placeholder="Search this collection" />
            {node?.children.length ? (
              <View style={s.pills}>
                {node.children.map(c => <Pressable key={c.id} style={s.pill} onPress={() => router.push(`/collection/${c.path}`)}><Text style={s.pillText}>{c.name}</Text></Pressable>)}
              </View>
            ) : null}
            <View style={{ marginHorizontal: -PAD }}>
              <Segmented options={[{ value: 'featured', label: 'Featured' }, { value: 'low', label: 'Price: low to high' }, { value: 'high', label: 'Price: high to low' }]} value={sort} onChange={setSort} />
            </View>
            {brands.length > 1 ? (
              <View style={s.pills}>
                <Pressable style={[s.pill, !brand && s.on]} onPress={() => setBrand('')}><Text style={s.pillText}>All brands</Text></Pressable>
                {brands.map(b => <Pressable key={b} style={[s.pill, brand === b && s.on]} onPress={() => setBrand(brand === b ? '' : b)}><Text style={s.pillText}>{b}</Text></Pressable>)}
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={list.isLoading ? <Skeleton height={200} count={2} /> : <EmptyState text="No gifts here yet." />}
      />
    </View>
  );
}

const s = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  pill: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: colors.sand },
  on: { backgroundColor: colors.gold },
  pillText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
});
