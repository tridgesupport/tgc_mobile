import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View, Text, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, fonts, Button, Input } from '@tgc/ui';
import { inquiryApi } from '../src/api';
import { useAuth } from '../src/session';
import { PAD } from '../src/ui';

export default function Enquire() {
  const { user } = useAuth();
  if (user) return <Form />;
  return (
    <View style={{ padding: PAD, gap: 12 }}>
      <Text style={s.muted}>Sign in to send an enquiry about this gift.</Text>
      <Button title="Sign in" onPress={() => router.push('/login')} testID="enquire-signin" />
    </View>
  );
}

function Form() {
  const { slug, name, moq } = useLocalSearchParams<{ slug: string; name?: string; moq?: string }>();
  const min = Math.max(1, Number(moq) || 1);
  const [quantity, setQuantity] = useState(String(min));
  const [note, setNote] = useState('');
  const [desiredDelivery, setDesiredDelivery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<{ routedToMaker: boolean } | null>(null);

  const submit = async () => {
    setBusy(true); setError('');
    try {
      setSent(await inquiryApi.send({ slug, quantity: Number(quantity), note, desiredDelivery }));
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };

  if (sent) {
    return (
      <View style={{ padding: PAD, gap: 12 }}>
        <Text style={s.title} testID="enquire-sent">Enquiry sent</Text>
        <Text style={s.muted}>{sent.routedToMaker ? 'The maker has your question.' : 'TGC Concierge has your question.'} We'll be in touch soon.</Text>
        <Button title="Done" onPress={() => router.back()} />
      </View>
    );
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={80}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {name ? <Text style={[s.title, { marginBottom: 14 }]}>{name}</Text> : null}
        <Input label={min > 1 ? `Quantity (minimum ${min})` : 'Quantity'} keyboardType="number-pad" maxLength={6} value={quantity} onChangeText={setQuantity} testID="enquire-quantity" />
        <Input label="Your question (optional)" placeholder="Colours, personalisation, anything you want to know" maxLength={500} multiline style={s.multi} value={note} onChangeText={setNote} testID="enquire-note" />
        <Input label="Needed by (YYYY-MM-DD, optional)" placeholder="2026-12-20" maxLength={10} keyboardType="numbers-and-punctuation" value={desiredDelivery} onChangeText={setDesiredDelivery} testID="enquire-date" />
        <Text style={[s.muted, { marginBottom: 12, fontSize: 13 }]}>Your email and phone number are not shared with the maker.</Text>
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Button title="Send enquiry" loading={busy} disabled={!(Number(quantity) >= min)} onPress={submit} testID="enquire-send" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink },
  muted: { fontFamily: fonts.sans, color: colors.muted, fontSize: 15 },
  multi: { minHeight: 110, textAlignVertical: 'top' },
  error: { fontFamily: fonts.sans, color: colors.danger, fontSize: 14, marginBottom: 10 },
});
