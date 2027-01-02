import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, fonts, Button, Input, Body, EmptyState, ErrorRetry, Skeleton, radius } from '@tgc/ui';
import { ApiError, img, LIVE, unwrapApi, UnwrapGift } from '../../src/api';
import { AddressForm, usePincode } from '../../src/AddressForm';
import { AddressDraft, cleanAddress } from '../../src/address';
import { PAD } from '../../src/ui';

/** The recipient of an address-free gift says where it should go. No sign-in: the link is the key. */
export default function Unwrap() {
  const { orderId, c = '' } = useLocalSearchParams<{ orderId: string; c?: string }>();
  const q = useQuery({ queryKey: ['unwrap', orderId, c], queryFn: () => unwrapApi.get(orderId, c), enabled: LIVE, staleTime: 0 });
  if (!LIVE) return <EmptyState text="Gift links need the live shop. This is a demo build." />;
  if (q.data) return <Gift orderId={orderId} code={c} gift={q.data} refresh={() => { void q.refetch(); }} />;
  if (q.error instanceof ApiError && q.error.status === 404) return <EmptyState text="We couldn't find that gift. Check the link you were sent." />;
  if (q.isError) return <ErrorRetry message={q.error.message} onRetry={() => { void q.refetch(); }} />;
  return <Skeleton height={110} count={3} />;
}

function Gift({ orderId, code, gift, refresh }: { orderId: string; code: string; gift: UnwrapGift; refresh: () => void }) {
  const [address, setAddress] = useState<AddressDraft>({});
  const pin = usePincode(address, setAddress);
  const [desiredDelivery, setDesiredDelivery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async () => {
    const clean = cleanAddress(address);
    if (typeof clean === 'string') return setError(clean);
    if (pin.status === 'unserviceable') return setError("We don't deliver to this pincode yet.");
    setBusy(true); setError('');
    try { await unwrapApi.submit(orderId, code, { address: clean, desiredDelivery: desiredDelivery.trim() }); setSent(true); }
    catch (e) {
      setError((e as Error).message);
      // Someone already added the address: show that state.
      if (e instanceof ApiError && e.status === 409) refresh();
    } finally { setBusy(false); }
  };

  const home = <Button title="Browse the collection" kind="ghost" onPress={() => router.replace('/(tabs)')} />;
  if (sent || gift.received) return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 12 }}>
      <Text style={s.title} testID={sent ? 'unwrap-thanks' : 'unwrap-received'}>{sent ? 'Thank you' : 'Address received'}</Text>
      <Body muted>{sent ? "We have your address. Your gift will be on its way." : 'We already have the address for this gift.'}</Body>
      {home}
    </ScrollView>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={80}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>{gift.senderName} sent you a gift</Text>
        {gift.giftMessage ? <Text style={s.message}>“{gift.giftMessage}”</Text> : null}
        {gift.items.map((item, i) => (
          <View key={i} style={s.item}>
            <Image source={item.image ? { uri: img(item.image)! } : undefined} style={s.image} contentFit="cover" />
            <Body style={{ flex: 1 }}>{item.name}{item.qty > 1 ? ` × ${item.qty}` : ''}</Body>
          </View>
        ))}
        <Text style={s.heading}>Where should it go?</Text>
        <AddressForm value={address} onChange={setAddress} pin={pin} />
        <Input label="When would you like it? (optional)" placeholder="Any weekday after 6pm" maxLength={100} value={desiredDelivery} onChangeText={setDesiredDelivery} testID="unwrap-delivery" />
        {error ? <Text style={s.error} testID="unwrap-error">{error}</Text> : null}
        <Button title="Send my address" loading={busy} onPress={submit} testID="unwrap-send" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 32, color: colors.ink, marginBottom: 8 },
  message: { fontFamily: fonts.serif, fontSize: 20, color: colors.ink, marginBottom: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 },
  image: { width: 64, height: 64, borderRadius: radius.control, backgroundColor: colors.sand },
  heading: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink, marginTop: 12, marginBottom: 10 },
  error: { fontFamily: fonts.sans, color: colors.danger, fontSize: 14, marginBottom: 10 },
});
