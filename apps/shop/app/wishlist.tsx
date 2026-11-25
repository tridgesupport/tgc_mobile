import React from 'react';
import { ScrollView, View } from 'react-native';
import { EmptyState } from '@tgc/ui';
import { PAD, ProductTile } from '../src/ui';
import { useWishlist } from '../src/session';
import { PRODUCTS, toCard } from '../src/mock/catalogue';

export default function Wishlist() {
  const wish = useWishlist();
  const items = wish.slugs.map(s => PRODUCTS.find(p => p.slug === s)).filter(Boolean).map(p => toCard(p!));
  if (!items.length) return <EmptyState text="Tap the heart on a gift to save it here." />;
  return (
    <ScrollView contentContainerStyle={{ padding: PAD }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {items.map(i => <ProductTile key={i.slug} item={i} />)}
      </View>
    </ScrollView>
  );
}
