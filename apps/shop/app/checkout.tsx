import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, Button, Input, Segmented, Sheet, formatINR } from '@tgc/ui';
import { PAD } from '../src/ui';
import { Address, useCart, useData } from '../src/session';
import { payFake, quoteDelivery } from '../src/mock/api';

type Method = 'upi' | 'card' | 'cod';

export default function Checkout() {
  const cart = useCart();
  const data = useData();
  const [addr, setAddr] = useState<Address | null>(data.addresses[0] ?? null);
  const [adding, setAdding] = useState(!data.addresses.length);
  const [f, setF] = useState({ name: '', phone: '', line1: '', city: '', state: '', pin: '' });
  const [quote, setQuote] = useState<{ fee: number; eta: string; serviceable: boolean } | null>(null);
  const [qErr, setQErr] = useState('');
  const [msg, setMsg] = useState('');
  const [method, setMethod] = useState<Method>('upi');
  const [ref, setRef] = useState('');
  const [pay, setPay] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    setQuote(null); setQErr('');
    if (addr) quoteDelivery(addr.pin, cart.total).then(setQuote).catch(e => setQErr(e.message));
  }, [addr, cart.total]);

  const fieldsOk = f.name && /^\d{10}$/.test(f.phone) && f.line1 && f.city && f.state && /^\d{6}$/.test(f.pin);
  const saveAddr = () => { setAddr(data.addAddress(f)); setAdding(false); setF({ name: '', phone: '', line1: '', city: '', state: '', pin: '' }); };
  const total = cart.total + (quote?.fee ?? 0);
  const ready = !!addr && !!quote?.serviceable && cart.lines.length > 0;
  const needsRef = method !== 'cod';

  const confirm = async () => {
    if (!addr || !quote) return;
    setBusy(true); setErr('');
    try {
      const { paymentId } = method === 'cod' ? { paymentId: 'COD' } : await payFake(method, ref.replace(/\s/g, ''));
      const order = data.placeOrder({ lines: cart.lines, subtotal: cart.total, delivery: quote.fee, total, address: addr, giftMessage: msg.trim() || undefined, payment: method, paymentId });
      cart.clear(); setPay(false);
      router.replace({ pathname: '/order/[id]', params: { id: order.id, fresh: '1' } });
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 60, gap: 14 }} keyboardShouldPersistTaps="handled">
      <Text style={s.h}>Deliver to</Text>
      {data.addresses.map(a => (
        <Pressable key={a.id} onPress={() => { setAddr(a); setAdding(false); }} style={[s.card, addr?.id === a.id && s.on]} testID={`addr-${a.id}`}>
          <Text style={s.b}>{a.name} · {a.phone}</Text>
          <Text style={s.m}>{a.line1}, {a.city}, {a.state} {a.pin}</Text>
        </Pressable>
      ))}
      {adding ? (
        <View style={{ gap: 10 }}>
          <Input label="Full name" value={f.name} onChangeText={v => setF({ ...f, name: v })} testID="a-name" />
          <Input label="Mobile (10 digits)" value={f.phone} keyboardType="number-pad" maxLength={10} onChangeText={v => setF({ ...f, phone: v })} testID="a-phone" />
          <Input label="Address" value={f.line1} onChangeText={v => setF({ ...f, line1: v })} testID="a-line1" />
          <Input label="City" value={f.city} onChangeText={v => setF({ ...f, city: v })} testID="a-city" />
          <Input label="State" value={f.state} onChangeText={v => setF({ ...f, state: v })} testID="a-state" />
          <Input label="Pincode" value={f.pin} keyboardType="number-pad" maxLength={6} onChangeText={v => setF({ ...f, pin: v })} testID="a-pin" />
          <Button title="Save address" disabled={!fieldsOk} onPress={saveAddr} />
        </View>
      ) : <Pressable onPress={() => setAdding(true)}><Text style={s.link}>+ Add a new address</Text></Pressable>}
      {qErr ? <Text style={s.err}>{qErr}</Text> : null}
      {quote && !quote.serviceable ? <Text style={s.err}>Sorry, we can't deliver to this pincode yet.</Text> : null}

      <Text style={s.h}>Gift message (optional)</Text>
      <Input value={msg} onChangeText={setMsg} multiline placeholder="Written by hand on a card" maxLength={200} style={{ minHeight: 70, textAlignVertical: 'top' }} testID="gift-msg" />

      <Text style={s.h}>Summary</Text>
      <View style={s.card}>
        {cart.lines.map(l => <View key={l.key} style={s.row}><Text style={[s.m, { flex: 1 }]} numberOfLines={1}>{l.qty} × {l.name}</Text><Text style={s.m}>{formatINR((l.price ?? 0) * l.qty)}</Text></View>)}
        <View style={s.row}><Text style={s.m}>Subtotal</Text><Text style={s.m}>{formatINR(cart.total)}</Text></View>
        <View style={s.row}><Text style={s.m}>Delivery{quote?.eta ? ` (${quote.eta})` : ''}</Text><Text style={s.m}>{quote ? (quote.fee ? formatINR(quote.fee) : 'Free') : '—'}</Text></View>
        <View style={s.row}><Text style={s.b}>Total</Text><Text style={s.tot} testID="checkout-total">{formatINR(total)}</Text></View>
      </View>
      <Button title={`Pay ${formatINR(total)}`} disabled={!ready} onPress={() => { setErr(''); setPay(true); }} />

      <Sheet visible={pay} onClose={() => !busy && setPay(false)} title="Secure payment (demo)">
        <View style={{ gap: 12 }}>
          <Segmented<Method> options={[{ value: 'upi', label: 'UPI' }, { value: 'card', label: 'Card' }, { value: 'cod', label: 'Cash on delivery' }]} value={method} onChange={m => { setMethod(m); setRef(''); setErr(''); }} />
          {method === 'upi' ? <Input label="UPI ID" value={ref} onChangeText={setRef} autoCapitalize="none" placeholder="name@bank" testID="upi" /> : null}
          {method === 'card' ? <Input label="Card number" value={ref} onChangeText={setRef} keyboardType="number-pad" placeholder="4111 1111 1111 1111" testID="card" /> : null}
          {method === 'cod' ? <Text style={s.m}>Pay in cash when your gift arrives.</Text> : <Text style={s.m}>Test mode: no money moves. A card ending 0000 is declined.</Text>}
          {err ? <Text style={s.err} testID="pay-error">{err}</Text> : null}
          <Button title={`Confirm ${formatINR(total)}`} loading={busy} disabled={needsRef && ref.replace(/\s/g, '').length < 6} onPress={confirm} />
        </View>
      </Sheet>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: fonts.sansMedium, fontSize: 13, letterSpacing: 1, color: colors.gold, textTransform: 'uppercase', marginTop: 6 },
  card: { padding: 14, backgroundColor: colors.card, borderRadius: 4, borderWidth: 1, borderColor: colors.sand, gap: 6 },
  on: { borderColor: colors.ink },
  b: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  m: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  tot: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  link: { fontFamily: fonts.sansMedium, color: colors.ink, textDecorationLine: 'underline' },
  err: { fontFamily: fonts.sans, fontSize: 13, color: colors.danger },
});
