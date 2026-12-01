import React from 'react';
import { Pressable, Text, View, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, fonts, formatINR } from '@tgc/ui';
import { Card, imgSource } from './api';
import { useWishlist } from './session';

export const PAD = 16;

/** Product tile for two-column grids. */
export function ProductTile({ item }: { item: Card }) {
  const { width } = useWindowDimensions();
  const w = (width - PAD * 3) / 2;
  const wish = useWishlist();
  const liked = wish.has(item.slug);
  return (
    <Pressable onPress={() => router.push(`/product/${item.slug}`)} style={{ width: w, marginBottom: PAD }} testID={`tile-${item.slug}`}>
      <View style={{ width: w, height: w * 1.25, backgroundColor: colors.sand, borderRadius: 4, overflow: 'hidden' }}>
        {item.image ? <Image source={imgSource(item.image.url)} style={StyleSheet.absoluteFill} contentFit="contain" transition={150} /> : null}
        <Pressable hitSlop={8} onPress={() => wish.toggle(item.slug, item)} style={s.heart} testID={`wish-${item.slug}`}>
          <Ionicons name={liked ? 'heart' : 'heart-outline'} size={18} color={liked ? colors.danger : colors.ink} />
        </Pressable>
        {item.soldOut ? <View style={s.sold}><Text style={s.soldText}>Sold out</Text></View> : null}
      </View>
      <Text style={s.brand} numberOfLines={1}>{item.brand}</Text>
      <Text style={s.name} numberOfLines={2}>{item.name}</Text>
      <Text style={s.price}>{item.priceVisible && item.price ? formatINR(item.price) : 'Price on request'}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  heart: { position: 'absolute', top: 8, right: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(252,250,247,0.9)', alignItems: 'center', justifyContent: 'center' },
  sold: { position: 'absolute', bottom: 8, left: 8, backgroundColor: colors.ink, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 2 },
  soldText: { color: colors.cream, fontFamily: fonts.sansMedium, fontSize: 11 },
  brand: { marginTop: 8, fontFamily: fonts.sans, fontSize: 11, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  name: { marginTop: 2, fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  price: { marginTop: 3, fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
});
