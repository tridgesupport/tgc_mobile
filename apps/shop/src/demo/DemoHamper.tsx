import React, { useState } from 'react';
import { ScrollView, Text, View, Pressable, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { colors, fonts, Button, Segmented, formatINR, radius } from '@tgc/ui';
import { PAD } from '../ui';
import { imgSource } from '../api';
import { useCart } from '../session';
import { PRODUCTS, toCard } from '../mock/catalogue';

const BUDGETS = [{ value: '1500', label: 'Up to ₹1,500' }, { value: '3000', label: 'Up to ₹3,000' }, { value: '6000', label: 'Up to ₹6,000' }];
const MIN = 3, MAX = 5;

export default function DemoHamper() {
  const cart = useCart();
  const [budget, setBudget] = useState('3000');
  const [sel, setSel] = useState<string[]>([]);
  const pool = PRODUCTS.filter(p => !p.soldOut && p.price && !p.hamperItems?.length && p.price <= Number(budget) / 2);
  const chosen = sel.map(id => PRODUCTS.find(p => p.id === id)!).filter(Boolean);
  const total = chosen.reduce((n, p) => n + (p.price ?? 0), 0);
  const over = total > Number(budget);
  const toggle = (id: string) => setSel(a => a.includes(id) ? a.filter(x => x !== id) : a.length < MAX ? [...a, id] : a);
  const done = () => {
    cart.add({ ...toCard(chosen[0]), name: 'Custom hamper', brand: 'The Gift Collective', price: total }, 1, { custom: chosen.map(p => p.name), price: total });
    router.replace('/(tabs)/cart');
  };
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 150 }}>
        <Text style={s.h}>Pick {MIN}–{MAX} items</Text>
        <View style={{ marginHorizontal: -PAD }}><Segmented options={BUDGETS} value={budget} onChange={v => { setBudget(v); setSel([]); }} /></View>
        <View style={s.grid}>
          {pool.map(p => {
            const on = sel.includes(p.id);
            return (
              <Pressable key={p.id} style={[s.item, on && { borderColor: colors.gold, borderWidth: 2 }]} onPress={() => toggle(p.id)} testID={`pick-${p.slug}`}>
                <Image source={imgSource(p.assets[0].url)} style={s.img} contentFit="contain" />
                <Text style={s.n} numberOfLines={2}>{p.name}</Text>
                <Text style={s.p}>{formatINR(p.price)}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={s.bar}>
        <Text style={s.n}>{chosen.length} chosen · {formatINR(total)}{over ? ' (over budget)' : ''}</Text>
        <Button title="Add hamper to cart" disabled={chosen.length < MIN || over} onPress={done} />
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  h: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 8 },
  item: { width: '31%', padding: 6, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card },
  img: { width: '100%', aspectRatio: 0.8, borderRadius: radius.control, backgroundColor: colors.sand },
  n: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink, marginTop: 4 },
  p: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: PAD, backgroundColor: colors.cream, borderTopWidth: 1, borderTopColor: colors.line, gap: 8 },
});
