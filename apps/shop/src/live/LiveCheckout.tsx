import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, Switch } from 'react-native';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { colors, fonts, Button, Input, EmptyState, Skeleton, formatINR } from '@tgc/ui';
import { addressApi, ApiError, checkoutApi, deliveryApi, PaymentResult, PAY_RETURN, SavedAddress } from '../api';
import { AddressDraft, cleanAddress, formatAddress } from '../address';
import { AddressForm, Chip, usePincode } from '../AddressForm';
import { PAD } from '../ui';
import { useAuth, useCart } from '../session';
import { useAddresses } from './queries';
import { SignInPrompt } from './SignInPrompt';

const SLOTS = ['9 am – 11 am', '11 am – 1 pm', '1 pm – 3 pm', '3 pm – 5 pm', '5 pm – 7 pm'];
const CHARGED = 'If you were charged, your order will appear under My Orders shortly.';

function useDebounced(value: string, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/** What the payment page sent back, or null if the customer did not pay. */
function paymentFrom(url: string): PaymentResult | null {
  const p = Linking.parse(url).queryParams ?? {};
  const { razorpay_payment_id: a, razorpay_order_id: b, razorpay_signature: c } = p;
  return typeof a === 'string' && typeof b === 'string' && typeof c === 'string' ? { razorpay_payment_id: a, razorpay_order_id: b, razorpay_signature: c } : null;
}

/** The website's checkout: the server prices the saved cart, quotes delivery and checks the payment. */
export default function LiveCheckout() {
  const { user } = useAuth();
  if (!user) return <SignInPrompt text="Sign in to check out." />;
  return <Form />;
}

function Form() {
  const { user } = useAuth();
  const cart = useCart();
  const client = useQueryClient();

  const [name, setName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [gift, setGift] = useState(false);
  const [recipient, setRecipient] = useState({ email: '', phone: '', message: '' });
  const [wanted, setWanted] = useState('');
  const [notes, setNotes] = useState('');

  const saved = useAddresses();
  const [address, setAddress] = useState<AddressDraft>({ kind: 'home' });
  const [picked, setPicked] = useState<SavedAddress | null>(null);
  const [saveForLater, setSaveForLater] = useState(true);
  const pick = (a: SavedAddress | null) => { setPicked(a); setAddress(a ? { ...a.address } : { kind: 'home' }); };
  // The default saved address is filled in once, if the buyer has not typed yet.
  const filled = useRef(false);
  useEffect(() => {
    if (filled.current || !saved.data) return;
    filled.current = true;
    const def = saved.data.find(a => a.isDefault) ?? saved.data[0];
    if (def && Object.keys(address).length <= 1) pick(def);
  }, [saved.data]);
  const editAddress = (next: AddressDraft) => {
    setAddress(next);
    // The pincode look-up only adds the map point; any other change makes it a new address.
    if (picked) {
      const changed = (Object.keys(next) as (keyof AddressDraft)[]).some(k => k !== 'lat' && k !== 'lng' && next[k] !== picked.address[k]);
      if (changed) setPicked(null);
    }
  };
  const pin = usePincode(address, editAddress);
  const fullAddress: AddressDraft = { ...address, recipientName: address.recipientName ?? name, phone: address.phone ?? phone };

  const [express, setExpress] = useState(false);
  const [slotOn, setSlotOn] = useState(false);
  const [slot, setSlot] = useState(SLOTS[0]);
  const [tick, setTick] = useState(0); // bump to force a re-quote
  const unavailable = cart.lines.filter(l => l.soldOut);
  const deviceOnly = cart.lines.filter(l => l.key.startsWith('custom-'));
  const needsQuote = cart.total > 0 && !unavailable.length && !deviceOnly.length;
  const quoteReady = gift || pin.status === 'ok';
  const request = JSON.stringify({
    addressFree: gift || undefined, pincode: gift ? undefined : address.pincode, lat: gift ? undefined : address.lat, lng: gift ? undefined : address.lng,
    options: { express, timeSlot: slotOn },
  });
  const settled = useDebounced(request, 400);
  const current = needsQuote && quoteReady && settled === request;
  const quoteQ = useQuery({
    queryKey: ['quote', cart.lines.map(l => `${l.key}:${l.qty}`).join(','), settled, tick],
    queryFn: () => deliveryApi.quote(JSON.parse(settled)),
    enabled: current, retry: false, staleTime: 0, gcTime: 0,
  });
  const reply = current ? quoteQ.data : undefined;
  const quote = reply?.quote ?? null;
  // Express exists only while the server says everything can be ready today.
  useEffect(() => { if (quote && !quote.expressAvailable && express) setExpress(false); }, [quote, express]);
  const delivery = quote ? quote.totalPaise / 100 : 0;
  const total = cart.total + delivery;
  const onRequest = cart.total <= 0 && cart.lines.length > 0;
  const quoteBlocked = needsQuote && (!reply || (reply.enabled && !reply.quote));

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const paying = useRef(false);

  const finish = (orderId: string) => {
    void client.invalidateQueries({ queryKey: ['orders'] });
    router.replace({ pathname: '/order/[id]', params: { id: orderId, fresh: '1' } });
    cart.retry();
  };

  const pay = async () => {
    if (paying.current) return;
    setMsg('');
    if (!name.trim()) { setMsg('Your name is required'); return; }
    let toAddress;
    if (gift) {
      if (!recipient.email.trim()) { setMsg('Recipient email is required'); return; }
    } else {
      const a = cleanAddress(fullAddress);
      if (typeof a === 'string') { setMsg(a); return; }
      if (pin.status !== 'ok') { setMsg('Please check the delivery pincode'); return; }
      toAddress = a;
    }
    paying.current = true; setBusy(true);
    try {
      const start = await checkoutApi.start(total, {
        customerName: name.trim(), customerPhone: phone.trim(), address: toAddress, desiredDelivery: wanted.trim(), notes: notes.trim(),
        giftingType: gift ? 'address-free' : 'standard',
        recipientEmail: gift ? recipient.email.trim() : undefined,
        recipientPhone: gift ? recipient.phone.trim() : undefined,
        giftMessage: gift ? recipient.message.trim() : undefined,
        quoteId: quote?.quoteId,
        slot: quote && slotOn ? slot : undefined,
      });
      // Best effort; never blocks the order.
      if (saveForLater && toAddress && !picked) {
        addressApi.save(toAddress).then(() => client.invalidateQueries({ queryKey: ['addresses'] })).catch(() => {});
      }
      if (start.orderId) { finish(start.orderId); return; }
      if (!start.id) { setMsg('Failed to start checkout'); return; }
      const result = await WebBrowser.openAuthSessionAsync(checkoutApi.payUrl(start.id), PAY_RETURN);
      const payment = result.type === 'success' ? paymentFrom(result.url) : null;
      if (!payment) {
        cart.retry();
        void client.invalidateQueries({ queryKey: ['orders'] });
        setMsg(`Payment was not completed. ${CHARGED}`);
        return;
      }
      try { finish((await checkoutApi.verify(payment)).orderId); }
      catch (e) { setMsg(`${(e as Error).message} ${CHARGED}`); }
    } catch (e) {
      const body = e instanceof ApiError && e.status === 409 ? e.body : undefined;
      if (body?.error === 'QUOTE_EXPIRED') {
        setTick(n => n + 1);
        setMsg('Your delivery price expired, so we refreshed it. Please check it and try again.');
      } else if (body) {
        cart.retry(); setTick(n => n + 1);
        setMsg(body.error === 'PRICE_CHANGED' ? 'Prices have changed since you opened checkout. Please review your order.'
          : `Some items can't be ordered right now: ${(body.problems ?? []).join('; ')}`);
      } else setMsg((e as Error).message);
    } finally { paying.current = false; setBusy(false); }
  };

  if (cart.loading) return <Skeleton height={110} />;
  if (!cart.lines.length) return <EmptyState text="Your cart is empty." />;

  const toggle = (label: string, value: boolean, onChange: (v: boolean) => void, testID: string) => (
    <View style={s.row}><Text style={[s.t, { flex: 1 }]}>{label}</Text><Switch value={value} onValueChange={onChange} trackColor={{ true: colors.gold }} testID={testID} /></View>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      {deviceOnly.length ? (
        <View style={s.card}>
          <Text style={s.err}>Hampers saved only on this phone can't be ordered online yet. Remove them to continue.</Text>
          {deviceOnly.map(l => <Button key={l.key} title={`Remove ${l.name}`} kind="ghost" onPress={() => cart.remove(l.key)} />)}
        </View>
      ) : null}

      <Text style={s.h}>Your details</Text>
      <Input label="Full name *" value={name} onChangeText={setName} testID="c-name" />
      <Input label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" testID="c-phone" />

      {toggle("Send as a gift — I don't know their address", gift, setGift, 'c-gift')}

      <Text style={s.h}>{gift ? 'Recipient details' : 'Deliver to'}</Text>
      {gift ? (
        <>
          <Text style={[s.m, { marginBottom: 12 }]}>The recipient will receive a link to reveal their gift and enter their delivery address.</Text>
          <Input label="Recipient email *" value={recipient.email} onChangeText={email => setRecipient(r => ({ ...r, email }))} keyboardType="email-address" autoCapitalize="none" testID="c-r-email" />
          <Input label="Recipient phone" value={recipient.phone} onChangeText={v => setRecipient(r => ({ ...r, phone: v }))} keyboardType="phone-pad" />
          <Input label="Personal gift message" value={recipient.message} onChangeText={message => setRecipient(r => ({ ...r, message }))} multiline placeholder="Write a note to the recipient..." style={s.area} />
        </>
      ) : (
        <>
          {saved.data?.length ? (
            <View style={s.chips}>
              {saved.data.map(a => <Chip key={a.id} label={a.label || `${a.address.recipientName}, ${a.address.pincode}`} on={picked?.id === a.id} onPress={() => pick(a)} testID={`addr-${a.id}`} />)}
              <Chip label="+ New address" on={!picked} onPress={() => pick(null)} />
            </View>
          ) : null}
          {picked ? <Text style={[s.m, { marginBottom: 12 }]}>{formatAddress(picked.address)}</Text> : null}
          <AddressForm value={address} onChange={editAddress} pin={pin} defaultName={name} defaultPhone={phone} />
          {!picked ? toggle('Save this address for next time', saveForLater, setSaveForLater, 'c-save') : null}
        </>
      )}

      <Text style={s.h}>Delivery</Text>
      <Input label="Desired delivery date" value={wanted} onChangeText={setWanted} placeholder="e.g. 12 December" testID="c-date" />
      {needsQuote && reply?.enabled !== false ? (
        <>
          {quote?.expressAvailable ? toggle('Same-day / express', express, setExpress, 'c-express') : null}
          {toggle('2-hour time slot', slotOn, setSlotOn, 'c-slot')}
          {slotOn ? <View style={s.chips}>{SLOTS.map(o => <Chip key={o} label={o} on={slot === o} onPress={() => setSlot(o)} />)}</View> : null}
        </>
      ) : null}
      <Input label="Notes / special requests" value={notes} onChangeText={setNotes} multiline style={s.area} testID="c-notes" />

      <Text style={s.h}>Summary</Text>
      <View style={s.card}>
        {cart.lines.map(l => (
          <View key={l.key} style={s.row}>
            <Text style={[s.m, { flex: 1 }, l.soldOut && s.err]} numberOfLines={2}>{l.qty} × {l.name}{l.soldOut ? ' (no longer available)' : ''}</Text>
            <Text style={s.m}>{l.price ? formatINR(l.price * l.qty) : 'On request'}</Text>
          </View>
        ))}
        {unavailable.map(l => <Button key={l.key} title={`Remove ${l.name}`} kind="ghost" onPress={() => cart.remove(l.key)} />)}
        <View style={s.row}><Text style={s.m}>Subtotal</Text><Text style={s.m}>{onRequest ? 'Price on request' : formatINR(cart.total)}</Text></View>
        {quote ? (
          <>
            <View style={s.row}><Text style={s.m}>{quote.route !== 'direct' ? 'Delivery & gift assembly' : 'Delivery'}</Text><Text style={s.m}>{delivery ? formatINR(delivery) : 'Free'}</Text></View>
            <Text style={s.small}>{quote.label} · Arrives by {new Date(quote.arrivesBy + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</Text>
            {quote.lines.map(l => <View key={l.key} style={s.row}><Text style={s.small}>{l.label}</Text><Text style={s.small}>{formatINR(l.paise / 100)}</Text></View>)}
          </>
        ) : needsQuote && reply?.enabled !== false ? (
          <Text style={s.small}>{!quoteReady ? 'Enter your pincode so we can price delivery.' : quoteQ.isError ? quoteQ.error.message : reply ? (reply.problems?.join('; ') || reply.reason || "We can't price delivery for this order.") : 'Working out delivery...'}</Text>
        ) : null}
        {quoteQ.isError ? <Button title="Try again" kind="ghost" onPress={() => { void quoteQ.refetch(); }} /> : null}
        <View style={s.row}><Text style={s.t}>Total</Text><Text style={s.tot} testID="checkout-total">{onRequest ? 'Price on request' : formatINR(total)}</Text></View>
        <Text style={s.small}>{quote ? 'Incl. delivery (with its GST) · Excl. taxes on items' : 'Excl. taxes & shipping'}</Text>
      </View>
      {msg ? <Text style={[s.err, { marginBottom: 12 }]} testID="pay-error">{msg}</Text> : null}
      <Button title={cart.total > 0 ? `Pay ${formatINR(total)}` : 'Place order'} loading={busy} testID="c-pay"
        disabled={!!unavailable.length || !!deviceOnly.length || quoteBlocked} onPress={pay} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: fonts.sansMedium, fontSize: 13, letterSpacing: 1, color: colors.gold, textTransform: 'uppercase', marginTop: 12, marginBottom: 10 },
  card: { padding: 14, backgroundColor: colors.card, borderRadius: 4, borderWidth: 1, borderColor: colors.sand, gap: 8, marginBottom: 14 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  area: { minHeight: 70, textAlignVertical: 'top' },
  t: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  m: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  small: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  tot: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  err: { fontFamily: fonts.sans, fontSize: 13, color: colors.danger },
});
