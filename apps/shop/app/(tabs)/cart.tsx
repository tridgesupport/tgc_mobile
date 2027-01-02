import React from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { colors, fonts, Button, EmptyState, ErrorRetry, Skeleton, formatINR, radius } from '@tgc/ui';
import { imgSource, LIVE } from '../../src/api';
import { FREE_SHIP_ABOVE } from '../../src/mock/api';
import { PAD } from '../../src/ui';
import { maxQtyFor, useAuth, useCart } from '../../src/session';

export default function CartScreen() {
  const cart = useCart();
  const { user } = useAuth();
  useFocusEffect(cart.retry);
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }}>
        <Text style={s.title}>Your cart</Text>
        {cart.loading ? <Skeleton height={120} count={2} flush /> : cart.error ? <ErrorRetry message={cart.error.message} onRetry={cart.retry} />
          : cart.lines.length === 0 ? <EmptyState title="Your cart is empty" text="Not sure where to start? Tell us who it's for and we'll suggest gifts."
            action={{ label: 'Find a gift', onPress: () => router.navigate('/(tabs)/find'), testID: 'cart-empty-find' }}
            secondary={{ label: 'Browse the shop', onPress: () => router.navigate('/(tabs)/shop'), testID: 'cart-empty-shop' }} /> : null}
        {cart.lines.map((l, i) => {
          const moq = Math.max(1, l.minOrderQty ?? 1);
          const maxQty = maxQtyFor(moq);
          return (
          <View key={l.key} style={[s.line, i > 0 && s.lineBelow]} testID={`cart-${l.slug}`}>
            <Pressable onPress={() => !l.custom && router.push(`/product/${l.slug}`)}>
              <Image source={imgSource(l.image)} style={s.thumb} contentFit="cover" />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={s.name} numberOfLines={2}>{l.name}</Text>
              <Text style={s.brand}>{l.brand}</Text>
              {l.variant ? <Text style={s.hint}>{l.variant}</Text> : null}
              {l.custom ? <Text style={s.hint} numberOfLines={2}>{l.custom.join(' · ')}</Text> : null}
              {l.soldOut ? <Text style={s.sold}>No longer available. Remove it to check out.</Text>
                : <Text style={s.price}>{l.price ? formatINR(l.price * l.qty) : 'Price on request'}</Text>}
              <View style={s.qty}>
                <View style={s.stepper}>
                  <Pressable style={s.qbtn} onPress={() => l.qty > moq ? cart.setQty(l.key, l.qty - 1) : cart.remove(l.key)} testID={`dec-${l.key}`} accessibilityRole="button" accessibilityLabel={l.qty > moq ? `One fewer ${l.name}` : `Remove ${l.name}`}>
                    <Ionicons name={l.qty > moq ? 'remove' : 'trash-outline'} size={18} color={colors.ink} />
                  </Pressable>
                  <Text style={s.qnum}>{l.qty}</Text>
                  <Pressable style={s.qbtn} disabled={l.qty >= maxQty || l.soldOut} onPress={() => cart.setQty(l.key, l.qty + 1)} testID={`inc-${l.key}`} accessibilityRole="button" accessibilityLabel={`One more ${l.name}`}>
                    <Ionicons name="add" size={18} color={colors.ink} style={(l.qty >= maxQty || l.soldOut) && { opacity: 0.3 }} />
                  </Pressable>
                </View>
                {l.qty > moq ? <Pressable onPress={() => cart.remove(l.key)} hitSlop={12} accessibilityRole="button"><Text style={s.remove}>Remove</Text></Pressable> : null}
              </View>
              {moq > 1 ? <Text style={s.hint}>Minimum order: {moq} units.</Text> : null}
              {l.qty >= maxQty ? <Text style={s.hint}>Need more than {maxQty}? Enquire with the maker.</Text> : null}
            </View>
          </View>
          );
        })}
      </ScrollView>
      {cart.lines.length ? (
        <View style={s.foot}>
          <View style={s.total}><Text style={s.totalLabel}>Subtotal</Text><Text style={s.totalNum}>{cart.total > 0 ? formatINR(cart.total) : 'Price on request'}</Text></View>
          {cart.total > 0 ? <Text style={[s.hint, { marginTop: 2 }]} testID="cart-delivery-hint">{LIVE
            ? 'Delivery is priced at checkout from your pincode.'
            : cart.total < FREE_SHIP_ABOVE ? `Add ${formatINR(FREE_SHIP_ABOVE - cart.total)} more for free delivery.` : 'Your order ships free.'}</Text> : null}
          <Button title={user ? 'Checkout' : 'Sign in to checkout'} disabled={cart.lines.some(l => l.soldOut || (!LIVE && !l.price))} onPress={() => router.push(user ? '/checkout' : { pathname: '/login', params: { next: '/checkout' } })} style={{ marginTop: 12 }} />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 40, color: colors.ink, marginBottom: 8 },
  line: { flexDirection: 'row', gap: 16, paddingVertical: 16 },
  lineBelow: { borderTopWidth: 1, borderTopColor: colors.line },
  thumb: { width: 96, height: 120, borderRadius: radius.control, backgroundColor: colors.sand },
  name: { fontFamily: fonts.sansMedium, fontSize: 17, lineHeight: 22, color: colors.ink },
  brand: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 2 },
  price: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink, marginTop: 4 },
  qty: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#CFC3B3', borderRadius: radius.control, backgroundColor: colors.card },
  qbtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  qnum: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink, minWidth: 24, textAlign: 'center', fontVariant: ['tabular-nums'] },
  remove: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, textDecorationLine: 'underline' },
  sold: { fontFamily: fonts.sans, fontSize: 14, color: colors.danger, marginTop: 4 },
  hint: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 6 },
  foot: { paddingHorizontal: PAD, paddingVertical: 16, backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.line },
  total: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  totalLabel: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  totalNum: { fontFamily: fonts.sansMedium, fontSize: 22, color: colors.ink },
});
