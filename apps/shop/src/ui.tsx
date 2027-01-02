import React from 'react';
import { Pressable, Text, View, StyleSheet, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { colors, fonts, formatINR, radius } from '@tgc/ui';
import { Card, PairCard, TreeNode, imgSource } from './api';
import { lineKey, useCart, useWishlist } from './session';

export const PAD = 16;

/** A collection as a photograph with its name; without a photo the name sits on a plain tile. */
export function CollectionTile({ node, width, ratio = 1 }: { node: TreeNode; width: number; ratio?: number }) {
  return (
    <Pressable onPress={() => router.push(`/collection/${node.path}`)} style={({ pressed }) => [{ width }, pressed && { opacity: 0.85 }]} testID={`coll-${node.slug}`} accessibilityRole="link">
      {node.image ? <Image source={imgSource(node.image.url)} style={[s.collPic, { width, height: width * ratio }]} contentFit="cover" transition={150} />
        : <View style={[s.collPic, { width, height: width * ratio * 0.5 }]} />}
      <Text style={s.collName} numberOfLines={2}>{node.name}</Text>
      <Text style={s.brand}>{node.productCount} {node.productCount === 1 ? 'gift' : 'gifts'}</Text>
    </Pressable>
  );
}

/** Product tile for two-column grids. */
export function ProductTile({ item }: { item: Card }) {
  const { width } = useWindowDimensions();
  const w = (width - PAD * 2 - 12) / 2;
  const wish = useWishlist();
  const liked = wish.has(item.slug);
  return (
    <Pressable onPress={() => router.push(`/product/${item.slug}`)} style={({ pressed }) => [{ width: w, marginBottom: 24 }, pressed && { opacity: 0.85 }]} testID={`tile-${item.slug}`}>
      <View style={{ width: w, height: w * 1.25, backgroundColor: colors.sand, borderRadius: radius.card, overflow: 'hidden' }}>
        {item.image ? <Image source={imgSource(item.image.url)} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
        <Pressable hitSlop={8} onPress={() => wish.toggle(item.slug, item)} style={s.heart} accessibilityRole="button" accessibilityLabel={liked ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`} testID={`wish-${item.slug}`}>
          <Ionicons name={liked ? 'heart' : 'heart-outline'} size={18} color={liked ? colors.danger : colors.ink} />
        </Pressable>
        {item.soldOut ? <View style={s.sold}><Text style={s.soldText}>Sold out</Text></View> : null}
      </View>
      <Text style={s.name} numberOfLines={2}>{item.name}</Text>
      <Text style={s.brand} numberOfLines={1}>{item.brand}</Text>
      <Text style={s.price}>{item.priceVisible && item.price ? formatINR(item.price) : 'Price on request'}</Text>
    </Pressable>
  );
}

/** Stand-in for a two-column grid while it loads. */
export function TileSkeleton({ rows = 2 }: { rows?: number }) {
  const { width } = useWindowDimensions();
  const w = (width - PAD * 2 - 12) / 2;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 24 }}>
      {Array.from({ length: rows * 2 }, (_, i) => (
        <View key={i} style={{ width: w, gap: 8, opacity: 0.6 }}>
          <View style={{ height: w * 1.25, borderRadius: radius.card, backgroundColor: colors.sand }} />
          <View style={{ height: 14, width: '80%', borderRadius: 4, backgroundColor: colors.sand }} />
          <View style={{ height: 14, width: '45%', borderRadius: 4, backgroundColor: colors.sand }} />
        </View>
      ))}
    </View>
  );
}

/** Products of another kind that go with the one being viewed, each with its own add button. */
export function PairsWith({ items }: { items: PairCard[] }) {
  const cart = useCart();
  return (
    <View testID="pairs-with">
      {items.map(item => {
        const variantId = item.variant?.id ?? '';
        const inCart = cart.lines.some(l => l.key === lineKey(item.slug, variantId));
        const open = () => router.push(`/product/${item.slug}`);
        return (
          <View key={item.slug} style={s.pair}>
            <Pressable onPress={open} style={s.pairMain} accessibilityRole="link" testID={`pair-${item.slug}`}>
              <Image source={imgSource(item.image?.url)} style={s.pairThumb} contentFit="cover" />
              <View style={{ flex: 1 }}>
                <Text style={[s.name, { marginTop: 0 }]} numberOfLines={2}>{item.name}</Text>
                {item.price ? <Text style={s.price}>{formatINR(item.price)}</Text> : null}
              </View>
            </Pressable>
            {inCart ? <Text style={s.pairIn}>In cart</Text> : (
              <Pressable style={({ pressed }) => [s.pairBtn, pressed && { opacity: 0.6 }]} accessibilityRole="button" testID={`pair-add-${item.slug}`}
                accessibilityLabel={item.hasOptions ? `Choose options for ${item.name}` : `Add ${item.name} to cart`}
                onPress={item.hasOptions ? open : () => cart.add(item, 1, { variantId, variant: item.variant?.title, price: item.price ?? undefined, minOrderQty: item.minOrderQty })}>
                <Text style={s.pairBtnText}>{item.hasOptions ? 'Options' : 'Add'}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  pair: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  pairMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  collPic: { borderRadius: radius.card, backgroundColor: colors.sand },
  collName: { marginTop: 8, fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 21, color: colors.ink },
  pairThumb: { width: 72, height: 72, borderRadius: radius.control, backgroundColor: colors.sand },
  pairBtn: { minHeight: 44, minWidth: 72, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  pairBtnText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  pairIn: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink, minWidth: 72, textAlign: 'center' },
  heart: { position: 'absolute', top: 8, right: 8, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,253,250,0.92)', alignItems: 'center', justifyContent: 'center' },
  sold: { position: 'absolute', bottom: 8, left: 8, backgroundColor: colors.ink, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  soldText: { color: colors.cream, fontFamily: fonts.sansMedium, fontSize: 12 },
  name: { marginTop: 10, fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 21, color: colors.ink },
  brand: { marginTop: 2, fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  price: { marginTop: 4, fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
});
