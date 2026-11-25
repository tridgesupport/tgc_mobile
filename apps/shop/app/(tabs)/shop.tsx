import React, { useState } from 'react';
import { ScrollView, Text, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, Skeleton, ErrorRetry, SearchBar, EmptyState } from '@tgc/ui';
import { catalogue } from '../../src/api';
import { PAD, ProductTile } from '../../src/ui';

export default function Shop() {
  const [q, setQ] = useState('');
  const searching = q.trim().length >= 2;
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['tree'], queryFn: catalogue.tree });
  const res = useQuery({ queryKey: ['search', q], queryFn: () => catalogue.list({ q: q.trim(), limit: 24 }), enabled: searching });
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Shop</Text>
        <SearchBar value={q} onChangeText={setQ} placeholder="Search gifts, brands…" />
        {searching ? (
          <View style={{ marginTop: 16 }}>
            {res.isLoading ? <Skeleton height={200} count={2} /> : !res.data?.items.length ? <EmptyState text={`No gifts match "${q}".`} /> : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                {res.data.items.map(i => <ProductTile key={i.slug} item={i} />)}
              </View>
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
});
