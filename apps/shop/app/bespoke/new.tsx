import React, { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { colors, fonts, Button, Input } from '@tgc/ui';
import { BespokeDraft, bespokeApi } from '../../src/api';
import { BespokeGate } from '../../src/Bespoke';
import { PAD } from '../../src/ui';

export default function NewRequest() {
  return <BespokeGate>{() => <Form />}</BespokeGate>;
}

function Form() {
  // `product` comes from a product page; the rest is the draft from the Find a gift chat.
  const p = useLocalSearchParams<{ product?: string; title?: string; brief?: string; occasion?: string; budgetMin?: string; budgetMax?: string }>();
  const client = useQueryClient();
  const [d, setDraft] = useState<BespokeDraft>({
    title: (p.title || p.product || '').slice(0, 120), brief: (p.brief ?? '').slice(0, 2000), occasion: (p.occasion ?? '').slice(0, 80),
    budgetMin: p.budgetMin ?? '', budgetMax: p.budgetMax ?? '', neededBy: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const field = (k: keyof BespokeDraft) => ({ value: d[k], onChangeText: (v: string) => setDraft(x => ({ ...x, [k]: v })), testID: `bespoke-${k}` });

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const r = await bespokeApi.create(d);
      client.invalidateQueries({ queryKey: ['bespoke'] });
      router.replace(`/bespoke/${r.id}`);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={80}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Input label="What are you looking for" placeholder="A hand-painted tea set" maxLength={120} {...field('title')} />
        <Input label="Tell us about them" placeholder="Who is it for, the style, colours, anything that matters" maxLength={2000} multiline style={s.multi} {...field('brief')} />
        <Input label="Occasion (optional)" placeholder="Wedding, birthday, thank you" maxLength={80} {...field('occasion')} />
        <Input label="Budget from (₹, optional)" keyboardType="number-pad" {...field('budgetMin')} />
        <Input label="Budget up to (₹, optional)" keyboardType="number-pad" {...field('budgetMax')} />
        <Input label="Needed by (YYYY-MM-DD, optional)" placeholder="2026-12-20" maxLength={10} keyboardType="numbers-and-punctuation" {...field('neededBy')} />
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Button title="Send to makers" loading={busy} disabled={d.title.trim().length < 3 || d.brief.trim().length < 10} onPress={submit} testID="bespoke-send" />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  multi: { minHeight: 110, textAlignVertical: 'top' },
  error: { fontFamily: fonts.sans, color: colors.danger, fontSize: 14, marginBottom: 10 },
});
