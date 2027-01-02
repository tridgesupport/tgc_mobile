import React, { useState } from 'react';
import { ScrollView, Text, View, Pressable, StyleSheet } from 'react-native';
import { colors, fonts, Button, Input, EmptyState, radius } from '@tgc/ui';
import { PAD } from '../src/ui';
import { useData } from '../src/session';
import { LIVE } from '../src/api';
import LiveAddresses from '../src/live/LiveAddresses';

const BLANK = { name: '', phone: '', line1: '', city: '', state: '', pin: '' };

function DemoAddresses() {
  const { addresses, addAddress, removeAddress } = useData();
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState(BLANK);
  const ok = f.name && f.phone.length >= 10 && f.line1 && f.city && f.state && /^\d{6}$/.test(f.pin);
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({ ...x, [k]: v }));
  return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 12 }} keyboardShouldPersistTaps="handled">
      {!addresses.length && !adding ? <EmptyState text="No saved addresses." /> : null}
      {addresses.map(a => (
        <View key={a.id} style={s.card}>
          <Text style={s.n}>{a.name} · {a.phone}</Text>
          <Text style={s.m}>{a.line1}, {a.city}, {a.state} {a.pin}</Text>
          <Pressable onPress={() => removeAddress(a.id)} testID={`rm-${a.id}`}><Text style={s.rm}>Remove</Text></Pressable>
        </View>
      ))}
      {adding ? (
        <View style={{ gap: 10 }}>
          <Input label="Full name" value={f.name} onChangeText={set('name')} />
          <Input label="Phone" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
          <Input label="Address" value={f.line1} onChangeText={set('line1')} />
          <Input label="City" value={f.city} onChangeText={set('city')} />
          <Input label="State" value={f.state} onChangeText={set('state')} />
          <Input label="Pincode" value={f.pin} onChangeText={set('pin')} keyboardType="number-pad" maxLength={6} />
          <Button title="Save address" disabled={!ok} onPress={() => { addAddress(f); setF(BLANK); setAdding(false); }} />
        </View>
      ) : <Button title="Add address" kind="ghost" onPress={() => setAdding(true)} />}
    </ScrollView>
  );
}
export default LIVE ? LiveAddresses : DemoAddresses;

const s = StyleSheet.create({
  card: { padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, gap: 4 },
  n: { fontFamily: fonts.sansMedium, color: colors.ink, fontSize: 16 },
  m: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14 },
  rm: { fontFamily: fonts.sansMedium, color: colors.danger, marginTop: 6 },
});
