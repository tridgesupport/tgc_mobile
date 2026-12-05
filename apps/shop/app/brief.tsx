import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, Button, Input, Body, EmptyState } from '@tgc/ui';
import { BriefDraft, briefApi, LIVE } from '../src/api';
import { Chip } from '../src/AddressForm';
import { SignInPrompt } from '../src/live/SignInPrompt';
import { PAD } from '../src/ui';
import { useAuth } from '../src/session';

const BUDGETS: { label: string; value: number | null }[] = [
  { label: 'Any', value: null },
  { label: '₹1,000', value: 1000 },
  { label: '₹2,500', value: 2500 },
  { label: '₹5,000', value: 5000 },
  { label: '₹10,000', value: 10000 },
];

export default function Brief() {
  const { user } = useAuth();
  if (!LIVE) return <EmptyState text="Briefs need the live shop. This is a demo build." action={{ label: 'Back to Home', onPress: () => router.navigate('/(tabs)'), testID: 'demo-home' }} />;
  if (!user) return <SignInPrompt text="Sign in to send a brief." />;
  return <Form />;
}

function Form() {
  const [d, setDraft] = useState<BriefDraft>({ recipient: '', occasion: '', budget: null, notes: '', deliveryBy: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = (k: 'recipient' | 'occasion' | 'notes' | 'deliveryBy') => ({ value: d[k], onChangeText: (v: string) => setDraft(x => ({ ...x, [k]: v })), testID: `brief-${k}` });

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const r = await briefApi.create(d);
      router.replace(`/results/${r.id}`);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={80}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Input label="Who is it for?" placeholder="My sister, a client, the team" maxLength={120} {...field('recipient')} />
        <Input label="Occasion" placeholder="Birthday, wedding, thank you" maxLength={120} {...field('occasion')} />
        <Body muted style={{ marginBottom: 6 }}>Budget</Body>
        <View style={s.chips}>
          {BUDGETS.map(b => <Chip key={b.label} label={b.label} on={d.budget === b.value} onPress={() => setDraft(x => ({ ...x, budget: b.value }))} testID={`brief-budget-${b.value ?? 'any'}`} />)}
        </View>
        <Input label="Anything else? (optional)" placeholder="Their taste, colours, what to avoid" maxLength={1000} multiline style={s.multi} {...field('notes')} />
        <Input label="Deliver by (YYYY-MM-DD, optional)" placeholder="2026-12-20" maxLength={10} keyboardType="numbers-and-punctuation" {...field('deliveryBy')} />
        {error ? <Text style={s.error} testID="brief-error">{error}</Text> : null}
        <Button title="Compose my gift" loading={busy} disabled={![d.recipient, d.occasion, d.notes].some(v => v.trim())} onPress={submit} testID="brief-send" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  multi: { minHeight: 110, textAlignVertical: 'top' },
  error: { fontFamily: fonts.sans, color: colors.danger, fontSize: 14, marginBottom: 10 },
});
