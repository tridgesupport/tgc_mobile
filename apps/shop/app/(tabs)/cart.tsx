import React from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { colors, fonts, Button, EmptyState, formatINR } from '@tgc/ui';
import { img } from '../../src/api';
import { PAD } from '../../src/ui';
import { MAX_QTY, useAuth, useCart } from '../../src/session';

export default function CartScreen() {
  const cart = useCart();
  const { user } = useAuth();
  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }}>
        <Text style={s.title}>Your cart</Text>
        {cart.lines.length === 0 ? <EmptyState text="Your cart is empty." /> : null}
        {cart.lines.map(l => (
          <View key={l.key} style={s.line} testID={`cart-${l.slug}`}>
            <Pressable onPress={() => !l.custom && router.push(`/product/${l.slug}`)}>
              <Image source={{ uri: img(l.image) ?? undefined }} style={s.thumb} contentFit="cover" />
            </Pressable>
            <View style={{ flex: 1 }}>
              <Text style={s.brand}>{l.brand}</Text>
              <Text style={s.name} numberOfLines={2}>{l.name}</Text>
              {l.variant ? <Text style={s.hint}>{l.variant}</Text> : null}
              {l.custom ? <Text style={s.hint} numberOfLines={2}>{l.custom.join(' · ')}</Text> : null}
              <Text style={s.price}>{l.price ? formatINR(l.price * l.qty) : ''}</Text>
              <View style={s.qty}>
                <Pressable style={s.qbtn} onPress={() => l.qty > 1 ? cart.setQty(l.key, l.qty - 1) : cart.remove(l.key)} testID={`dec-${l.key}`}><Text style={s.qtxt}>−</Text></Pressable>
                <Text style={s.qnum}>{l.qty}</Text>
                <Pressable style={s.qbtn} disabled={l.qty >= MAX_QTY} onPress={() => cart.setQty(l.key, l.qty + 1)} testID={`inc-${l.key}`}><Text style={[s.qtxt, l.qty >= MAX_QTY && { opacity: 0.3 }]}>+</Text></Pressable>
                <Pressable onPress={() => cart.remove(l.key)} style={{ marginLeft: 'auto' }}><Text style={s.remove}>Remove</Text></Pressable>
              </View>
              {l.qty >= MAX_QTY ? <Text style={s.hint}>Need more than {MAX_QTY}? Enquire with the maker.</Text> : null}
            </View>
          </View>
        ))}
        {cart.lines.length ? (
          <View style={{ marginTop: 20 }}>
            <View style={s.total}><Text style={s.name}>Subtotal</Text><Text style={s.totalNum}>{formatINR(cart.total)}</Text></View>
            <Text style={s.hint}>Delivery is calculated at checkout. Free above ₹3,000.</Text>
            <Button title={user ? 'Checkout' : 'Sign in to checkout'} onPress={() => router.push(user ? '/checkout' : '/login')} style={{ marginTop: 14 }} />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 34, color: colors.ink, marginBottom: 8 },
  line: { flexDirection: 'row', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.sand },
  thumb: { width: 84, height: 105, borderRadius: 3, backgroundColor: colors.sand },
  brand: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 0.8, color: colors.muted, textTransform: 'uppercase' },
  name: { fontFamily: fonts.sans, fontSize: 15, color: colors.ink, marginTop: 2 },
  price: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink, marginTop: 4 },
  qty: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 12 },
  qbtn: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  qtxt: { fontFamily: fonts.sansMedium, fontSize: 18, color: colors.ink, lineHeight: 22 },
  qnum: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink, minWidth: 16, textAlign: 'center' },
  remove: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, textDecorationLine: 'underline' },
  hint: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 6 },
  total: { flexDirection: 'row', justifyContent: 'space-between' },
  totalNum: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink },
});
