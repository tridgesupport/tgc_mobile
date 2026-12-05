import React, { useState } from 'react';
import { ScrollView, View, Text, StyleSheet, FlatList, Pressable, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, Button, Skeleton, ErrorRetry, formatINR } from '@tgc/ui';
import { catalogue, imgSource } from '../../src/api';
import { PAD, ProductTile } from '../../src/ui';
import { MAX_QTY, lineKey, maxQtyFor, useCart, useWishlist } from '../../src/session';

export default function ProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { width } = useWindowDimensions();
  const cart = useCart();
  const wish = useWishlist();
  const [vi, setVi] = useState(0);
  const [page, setPage] = useState(0);
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['product', slug], queryFn: () => catalogue.product(slug) });
  if (isLoading) return <View style={{ padding: PAD }}><Skeleton height={300} count={2} /></View>;
  if (error || !data) return <ErrorRetry message={(error as Error)?.message} onRetry={refetch} />;
  const p = data.product;
  const about = (p.description || '').replace(/<[^>]+>/g, ' ').split(/\s+/).join(' ').trim();
  const images = p.assets.filter(a => a.type === 'image');
  const variants = p.variants.length > 1 ? p.variants : [];
  const v = variants[vi];
  const price = v?.price ?? p.price;
  const vLabel = v?.title;
  // Same choice as the website: the picked option, else the first available variant, even when there is only one.
  const variantId = (v ?? p.variants.find(x => x.availableForSale) ?? p.variants[0])?.id ?? '';
  const key = lineKey(p.slug, variantId);
  const inCart = cart.lines.find(l => l.key === key)?.qty ?? 0;
  const moq = Math.max(1, p.minOrderQty || 1);
  const maxQty = maxQtyFor(moq);
  const unavailable = p.soldOut || (v ? !v.availableForSale : false);
  const enquire = p.enquireOnly || !p.priceVisible || !price;
  const liked = wish.has(p.slug);
  const cartCount = cart.count;
  const card = { slug: p.slug, name: p.name, brand: p.brand, price: price ?? null, minOrderQty: moq, image: p.assets[0] ?? null, priceVisible: true, soldOut: false, path: data.path, isHamper: !!p.hamperItems?.length };
  const deliveryCopy = p.deliveryDays
    ? `Dispatched by the maker in ${p.deliveryDays} business day${p.deliveryDays === 1 ? '' : 's'}.`
    : 'Dispatched by the maker upon order confirmation.';
  const returnsCopy = p.returnable
    ? (p.returnDays ? `${p.returnDays}-day returns accepted on standard orders.` : 'Returns accepted on standard orders.')
    : 'Non-returnable (made to order / final sale).';
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: p.name, headerRight: () => (
        <View style={s.headerIcons}>
          <Pressable onPress={() => wish.toggle(p.slug, card)} hitSlop={10} testID="product-wish"><Ionicons name={liked ? 'heart' : 'heart-outline'} size={22} color={liked ? colors.danger : colors.ink} /></Pressable>
          <Pressable onPress={() => router.navigate('/(tabs)/cart')} hitSlop={10} style={s.cartBtn} testID="product-cart" accessibilityLabel={`Cart, ${cartCount} item${cartCount === 1 ? '' : 's'}`}>
            <Ionicons name="bag-outline" size={22} color={colors.ink} />
            {cartCount ? <View style={s.badge}><Text style={s.badgeText}>{cartCount > 99 ? '99+' : cartCount}</Text></View> : null}
          </Pressable>
        </View>) }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
        <FlatList data={images} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(a, i) => a.url + i}
          onMomentumScrollEnd={e => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => <Image source={imgSource(item.url)} style={{ width, height: width * 1.2, backgroundColor: colors.sand }} contentFit="contain" />} />
        {images.length > 1 ? <View style={s.dots}>{images.map((_, i) => <View key={i} style={[s.dot, i === page && { backgroundColor: colors.ink }]} />)}</View> : null}
        <View style={{ padding: PAD }}>
          <Text style={s.brand}>{p.brand}</Text>
          <Text style={s.name} testID="product-name">{p.name}</Text>
          <Text style={s.price}>{!enquire && price ? formatINR(price) : 'Price on request'}</Text>
          {moq > 1 ? (
            <View style={{ alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.card }}>
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 12, color: colors.ink }} testID="product-moq">Minimum order: {moq} units</Text>
            </View>
          ) : null}
          {variants.length ? (
            <View style={{ marginTop: 16 }}>
              <Text style={s.h}>Option</Text>
              <View style={s.chips}>
                {variants.map((x, i) => (
                  <Pressable key={x.id} disabled={!x.availableForSale} onPress={() => setVi(i)} testID={`variant-${i}`}
                    style={[s.chip, i === vi && s.chipOn, !x.availableForSale && { opacity: 0.4 }]}>
                    <Text style={[s.chipText, i === vi && { color: colors.cream }]}>{x.title}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          {p.hamperItems?.length ? (
            <View style={{ marginTop: 16 }}>
              <Text style={s.h}>What's inside</Text>
              {p.hamperItems.map((h, i) => <Text key={i} style={s.body}>• {h.title}</Text>)}
            </View>
          ) : null}
          {about ? <><Text style={[s.h, { marginTop: 20 }]}>About</Text><Text style={s.body}>{about}</Text></> : null}
          <Text style={[s.h, { marginTop: 20 }]}>Delivery &amp; Returns</Text>
          <Text style={s.body} testID="product-delivery">{deliveryCopy}</Text>
          <Text style={[s.body, { marginTop: 4, color: colors.muted }]} testID="product-returns">{returnsCopy}</Text>
        </View>
        {p.related?.length ? (
          <View style={{ paddingHorizontal: PAD }}>
            <Text style={[s.h, { marginBottom: 10 }]}>You may also like</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              {p.related.slice(0, 4).map(c => <ProductTile key={c.slug} item={c} />)}
            </View>
          </View>
        ) : null}
      </ScrollView>
      <View style={s.bar}>
        {!enquire && !unavailable ? (
          <Button
            title={inCart >= maxQty ? `Max ${maxQty} in cart` : inCart ? `Add another (${inCart} in cart)` : (moq > 1 ? `Add ${moq} to cart (MOQ)` : 'Add to cart')}
            disabled={inCart >= maxQty}
            onPress={() => cart.add(card, inCart ? 1 : moq, { variant: vLabel, variantId, price: price ?? undefined, minOrderQty: moq })}
          />
        ) : unavailable ? <Button title="Sold out" kind="ghost" disabled onPress={() => {}} />
          : <Button
              title={p.acceptsCustomerQueries ? 'Enquire with the maker' : 'Enquire with TGC Concierge'}
              kind="ghost"
              onPress={() => router.push({ pathname: '/enquire', params: { slug: p.slug, name: p.name, moq: String(moq) } })}
            />}
        {inCart ? <Button title="View cart" kind="ghost" onPress={() => router.push('/(tabs)/cart')} style={{ marginTop: 8 }} /> : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  // Padding keeps the badge inside the button: Android's native header clips anything outside it.
  cartBtn: { paddingVertical: 6, paddingRight: 10 },
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.sansMedium, fontSize: 11, color: colors.cream },
  brand: { fontFamily: fonts.sans, fontSize: 12, letterSpacing: 1.2, color: colors.muted, textTransform: 'uppercase' },
  name: { fontFamily: fonts.serif, fontSize: 30, lineHeight: 34, color: colors.ink, marginTop: 4 },
  price: { fontFamily: fonts.sansMedium, fontSize: 18, color: colors.ink, marginTop: 8 },
  h: { fontFamily: fonts.sansMedium, fontSize: 13, letterSpacing: 1, color: colors.gold, textTransform: 'uppercase', marginBottom: 6 },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.ink },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: PAD, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.sand },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.sand },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1, borderColor: colors.sand, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
});
