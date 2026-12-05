import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, Skeleton, ErrorRetry, SearchBar, EmptyState, Segmented } from '@tgc/ui';
import { catalogue, CatalogueSort } from '../../src/api';
import { PAD, ProductTile } from '../../src/ui';

const SORTS: { value: CatalogueSort; label: string }[] = [
  { value: 'selection', label: 'Best match' }, { value: 'low', label: 'Price: low to high' },
  { value: 'high', label: 'Price: high to low' }, { value: 'name', label: 'Name' },
];

export default function Shop() {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<CatalogueSort>('selection');
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  // Home's search icon opens this tab with focus=1: put the cursor in the search box, then clear the flag.
  useEffect(() => {
    if (focus !== '1') return;
    // Clear the flag inside the timer: clearing it first re-runs this effect and its cleanup cancels the focus.
    const t = setTimeout(() => {
      input.current?.focus();
      router.setParams({ focus: undefined });
    }, 250);
    return () => clearTimeout(t);
  }, [focus]);
  const searching = q.trim().length >= 2;
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['tree'], queryFn: catalogue.tree });
  const res = useQuery({ queryKey: ['search', q, sort], queryFn: () => catalogue.list({ q: q.trim(), sort, limit: 60 }), enabled: searching });
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Shop</Text>
        <View style={{ marginHorizontal: -PAD }}>
          <SearchBar value={q} onChangeText={setQ} placeholder="Search gifts, brands…" inputRef={input} testID="shop-search" />
        </View>
        {searching ? (
          <View style={{ marginTop: 8 }}>
            <View style={{ marginHorizontal: -PAD, marginBottom: 8 }}>
              <Segmented options={SORTS} value={sort} onChange={setSort} />
            </View>
            {res.isLoading ? <Skeleton height={200} count={2} /> : res.error ? <ErrorRetry message={(res.error as Error).message} onRetry={res.refetch} /> : !res.data?.items.length ? <EmptyState text={`No exact matches for "${q}".`} /> : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {res.data.items.map(i => <ProductTile key={i.slug} item={i} />)}
              </View>
            )}
            {res.data && res.data.total > res.data.items.length ? <Text style={s.more}>Showing {res.data.items.length} of {res.data.total}. Type more to narrow it down.</Text> : null}
            {res.isLoading ? null : (
              <Pressable style={s.describe} onPress={() => router.push({ pathname: '/(tabs)/find', params: { q: q.trim() } })} testID="search-describe">
                <Text style={s.describeText}>Cannot see it? <Text style={s.link}>Describe it instead →</Text></Text>
              </Pressable>
            )}
          </View>
        ) : (
          <>
            {isLoading ? <Skeleton height={56} count={6} /> : error ? <ErrorRetry message={(error as Error).message} onRetry={refetch} /> : null}
            {data?.map(root => (
              <View key={root.id} style={{ marginTop: 20 }}>
                <Text style={s.section}>{root.name}</Text>
                {root.children.map(c => (
                  <Pressable key={c.id} style={s.row} onPress={() => router.push(`/collection/${c.path}`)} testID={`coll-${c.slug}`}>
                    <Text style={s.rowText}>{c.name}</Text>
                    <Text style={s.count}>{c.productCount}</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                  </Pressable>
                ))}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 34, color: colors.ink, marginBottom: 12 },
  section: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 1.5, color: colors.gold, textTransform: 'uppercase', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.sand, gap: 8 },
  rowText: { flex: 1, fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  count: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  more: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, textAlign: 'center' },
  describe: { paddingVertical: 20, alignItems: 'center' },
  describeText: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  link: { color: colors.ink, textDecorationLine: 'underline' },
});
