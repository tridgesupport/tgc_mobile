import React, { useState } from 'react';
import { ScrollView, Text, View, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { colors, fonts, Button, Input, Badge } from '@tgc/ui';
import { PAD } from '../src/ui';
import { useData } from '../src/session';
import { byId } from '../src/mock/catalogue';

export default function BespokeScreen() {
  const { product } = useLocalSearchParams<{ product?: string }>();
  const { bespoke, addBespoke } = useData();
  const ref = product ? byId(product) : undefined;
  const [brief, setBrief] = useState('');
  const [budget, setBudget] = useState('');
  return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 12 }} keyboardShouldPersistTaps="handled">
      {ref ? <Text style={s.ref}>About: {ref.name}</Text> : null}
      <Input label="What would you like made?" value={brief} onChangeText={setBrief} multiline style={{ minHeight: 90, textAlignVertical: 'top' }} testID="brief" />
      <Input label="Budget (₹)" value={budget} onChangeText={setBudget} keyboardType="number-pad" testID="budget" />
      <Button title="Send request" disabled={brief.trim().length < 10} onPress={() => { addBespoke({ product: ref?.name, brief: brief.trim(), budget }); setBrief(''); setBudget(''); }} />
      {bespoke.length ? <Text style={s.h}>Your requests</Text> : null}
      {bespoke.map(b => (
        <View key={b.id} style={s.card}>
          <View style={s.row}><Text style={s.m}>{new Date(b.at).toLocaleDateString()}</Text><Badge text={b.status} tone={b.status === 'quoted' ? 'ok' : 'neutral'} /></View>
          {b.product ? <Text style={s.n}>{b.product}</Text> : null}
          <Text style={s.m}>{b.brief}</Text>
          {b.budget ? <Text style={s.m}>Budget ₹{b.budget}</Text> : null}
        </View>
      ))}
    </ScrollView>
  );
}
const s = StyleSheet.create({
  ref: { fontFamily: fonts.sansMedium, color: colors.gold, fontSize: 14 },
  h: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink, marginTop: 12 },
  card: { padding: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.sand, borderRadius: 4, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  n: { fontFamily: fonts.sansMedium, color: colors.ink, fontSize: 15 },
  m: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14 },
});
