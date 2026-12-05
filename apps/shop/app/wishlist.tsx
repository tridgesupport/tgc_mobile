import React from 'react';
import { ScrollView, View } from 'react-native';
import { useQueries } from '@tanstack/react-query';
import { router, useFocusEffect } from 'expo-router';
import { EmptyState, ErrorRetry, Skeleton } from '@tgc/ui';
import { PAD, ProductTile } from '../src/ui';
import { useWishlist } from '../src/session';
import { Card, catalogue } from '../src/api';

export default function Wishlist() {
  const wish = useWishlist();
  useFocusEffect(wish.retry);
  // Signed out, only slugs are saved: fetch each product for its tile.
  const found = useQueries({ queries: (wish.items ? [] : wish.slugs).map(slug => ({ queryKey: ['product', slug], queryFn: () => catalogue.product(slug) })) });
  const items: Card[] = wish.items ?? found.flatMap(({ data }) => {
    if (!data) return [];
    const p = data.product;
    return [{ id: p.id, slug: p.slug, name: p.name, brand: p.brand, price: p.price ?? null, priceVisible: p.priceVisible, soldOut: p.soldOut, minOrderQty: p.minOrderQty, image: p.assets[0] ?? null, path: data.path, isHamper: !!p.hamperItems?.length }];
  });
  if (wish.loading || found.some(q => q.isLoading)) return <View style={{ padding: PAD }}><Skeleton height={220} count={2} /></View>;
  if (wish.error) return <ErrorRetry message={wish.error.message} onRetry={wish.retry} />;
  if (!items.length) {
    const failed = found.find(q => q.error);
    if (failed) return <ErrorRetry message={(failed.error as Error).message} onRetry={() => found.forEach(q => q.refetch())} />;
    return <EmptyState text="Tap the heart on a gift to save it here." action={{ label: 'Browse the shop', onPress: () => router.navigate('/(tabs)/shop'), testID: 'wish-empty-shop' }} />;
  }
  return (
    <ScrollView contentContainerStyle={{ padding: PAD }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {items.map(i => <ProductTile key={i.slug} item={i} />)}
      </View>
    </ScrollView>
  );
}
