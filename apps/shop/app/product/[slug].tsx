import React, { useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView, View, Text, StyleSheet, FlatList, Pressable, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, Button, Skeleton, ErrorRetry, formatINR, radius } from '@tgc/ui';
import { catalogue, imgSource } from '../../src/api';
import { PAD, PairsWith, ProductTile } from '../../src/ui';
import { MAX_QTY, lineKey, maxQtyFor, useCart, useWishlist } from '../../src/session';

export default function ProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { width } = useWindowDimensions();
  const cart = useCart();
  const wish = useWishlist();
  const [picked, setVi] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const [shape, setShape] = useState(1.2);
  const [more, setMore] = useState(false);
  const { bottom } = useSafeAreaInsets();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['product', slug], queryFn: () => catalogue.product(slug) });
  if (isLoading) return <View><View style={{ height: width, backgroundColor: colors.sand, opacity: 0.6 }} /><Skeleton height={40} count={3} /></View>;
  if (error || !data) return <ErrorRetry message={(error as Error)?.message} onRetry={refetch} />;
  const p = data.product;
  const about = (p.description || '').replace(/<[^>]+>/g, ' ').split(/\s+/).join(' ').trim();
  const images = p.assets.filter(a => a.type === 'image');
  const variants = p.variants.length > 1 ? p.variants : [];
  // Open on an option that can be bought, not on a sold-out first one.
  const vi = picked ?? Math.max(0, variants.findIndex(x => x.availableForSale));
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
      <Stack.Screen options={{ title: '', headerRight: () => (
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
          renderItem={({ item, index }) => <Image source={imgSource(item.url)} style={{ width, height: width * shape, backgroundColor: colors.sand }} contentFit="cover" transition={200}
            // The gallery takes the first photo's own shape, so it fills the width with no bars.
            onLoad={index ? undefined : e => { const r = e.source.height / e.source.width; if (r > 0) setShape(Math.min(1.35, Math.max(0.8, r))); }} />} />
        {images.length > 1 ? <View style={s.dots}>{images.map((_, i) => <View key={i} style={[s.dot, i === page && { backgroundColor: colors.gold }]} />)}</View> : null}
        <View style={{ padding: PAD }}>
          <Text style={s.name} testID="product-name">{p.name}</Text>
          <Text style={s.brand}>{p.brand}</Text>
          <Text style={s.price}>{!enquire && price ? formatINR(price) : 'Price on request'}</Text>
          {moq > 1 ? (
            <Text style={[s.body, { color: colors.muted, marginTop: 4 }]} testID="product-moq">Minimum order: {moq} units</Text>
          ) : null}
          {variants.length ? (
            <View style={{ marginTop: 24 }}>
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
            <View style={{ marginTop: 32 }}>
              <Text style={s.h}>What's inside</Text>
              {p.hamperItems.map((h, i) => <Text key={i} style={[s.body, i ? s.inside : { paddingBottom: 10 }]}>{h.title}</Text>)}
            </View>
          ) : null}
          {about ? (
            <View style={{ marginTop: 32 }}>
              <Text style={s.h}>About</Text>
              <Text style={s.body} numberOfLines={about.length > 320 && !more ? 6 : undefined}>{about}</Text>
              {about.length > 320 ? <Pressable onPress={() => setMore(!more)} hitSlop={12} style={{ marginTop: 8 }} accessibilityRole="button"><Text style={s.link}>{more ? 'Show less' : 'Read more'}</Text></Pressable> : null}
            </View>
          ) : null}
          <View style={{ marginTop: 32 }}>
            <Text style={s.h}>Delivery and returns</Text>
            <View style={s.fact}><Ionicons name="cube-outline" size={22} color={colors.ink} /><Text style={[s.body, { flex: 1 }]} testID="product-delivery">{deliveryCopy}</Text></View>
            <View style={s.fact}><Ionicons name="return-down-back-outline" size={22} color={colors.ink} /><Text style={[s.body, { flex: 1 }]} testID="product-returns">{returnsCopy}</Text></View>
          </View>
        </View>
        {p.pairsWith?.length ? (
          <View style={{ paddingHorizontal: PAD, marginTop: 24, marginBottom: 16 }}>
            <Text style={s.h}>Pairs well with</Text>
            <PairsWith items={p.pairsWith} />
          </View>
        ) : null}
        {p.related?.length ? (
          <View style={{ paddingHorizontal: PAD, marginTop: 24 }}>
            <Text style={[s.h, { marginBottom: 12 }]}>You may also like</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
              {p.related.slice(0, 4).map(c => <ProductTile key={c.slug} item={c} />)}
            </View>
          </View>
        ) : null}
      </ScrollView>
      <View style={[s.bar, { paddingBottom: 12 + bottom }]}>
        {inCart ? <Button title="View cart" kind="ghost" onPress={() => router.push('/(tabs)/cart')} style={{ flex: 1 }} />
          : !enquire && price ? <View><Text style={s.barPrice}>{formatINR(moq > 1 ? price * moq : price)}</Text>{moq > 1 ? <Text style={s.barNote}>for {moq}</Text> : null}</View> : null}
        {!enquire && !unavailable ? (
          <Button
            title={inCart >= maxQty ? `Max ${maxQty} in cart` : inCart ? `Add another (${inCart} in cart)` : (moq > 1 ? `Add ${moq} to cart` : 'Add to cart')}
            disabled={inCart >= maxQty} style={{ flex: inCart ? 1.5 : 1 }}
            onPress={() => cart.add(card, inCart ? 1 : moq, { variant: vLabel, variantId, price: price ?? undefined, minOrderQty: moq })}
          />
        ) : unavailable ? <Button title="Sold out" kind="ghost" disabled onPress={() => {}} style={{ flex: 1 }} />
          : <Button
              title={p.acceptsCustomerQueries ? 'Enquire with the maker' : 'Enquire with TGC Concierge'}
              style={{ flex: 1 }}
              onPress={() => router.push({ pathname: '/enquire', params: { slug: p.slug, name: p.name, moq: String(moq) } })}
            />}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  // Padding keeps the badge inside the button: Android's native header clips anything outside it.
  cartBtn: { paddingVertical: 6, paddingRight: 10 },
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.cream },
  name: { fontFamily: fonts.serif, fontSize: 36, lineHeight: 43, color: colors.ink, marginTop: 8 },
  brand: { fontFamily: fonts.sans, fontSize: 16, color: colors.muted, marginTop: 4 },
  price: { fontFamily: fonts.sansMedium, fontSize: 20, color: colors.ink, marginTop: 12 },
  h: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink, marginBottom: 8 },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24, color: colors.ink },
  link: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.goldInk },
  inside: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  fact: { flexDirection: 'row', gap: 12, paddingVertical: 8 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: PAD, paddingTop: 12, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  barPrice: { fontFamily: fonts.sansMedium, fontSize: 20, color: colors.ink, minWidth: 88 },
  barNote: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 4, marginTop: 12 },
  dot: { width: 20, height: 3, borderRadius: 2, backgroundColor: '#D6CABA' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: radius.control, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
});
