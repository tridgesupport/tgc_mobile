import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useMutation } from '@tanstack/react-query';
import { colors, fonts, Button, ErrorRetry, formatINR } from '@tgc/ui';
import { api, imgSource, LIVE } from '../../src/api';
import { findApi } from '../../src/mock/api';
import { PAD } from '../../src/ui';
import { router, useLocalSearchParams } from 'expo-router';
import { HamperPicture } from '../../src/HamperPicture';
import { AiHampers } from '../../src/AiHampers';

type Option = { label: string; add_text: string };
type Question = { slot: string; question: string; why?: string; options: Option[] };
type Result = { id: string; slug?: string; title: string; brand: string; price: number | null; image: string; line: string };
type FindResponse = { view: 'questions' | 'results' | string; flow?: { base: string; message: string; first: Question }; results?: Result[]; heading?: string; note?: string; error?: string; query?: string; budget?: number | null; refine?: { label: string; query: string }[]; vibes?: { label: string; query: string }[] };

// The website's budget buttons.
const BUDGETS: [string, number | null][] = [['Any', null], ['Under ₹1,000', 1000], ['Under ₹2,500', 2500], ['Under ₹5,000', 5000], ['Under ₹10,000', 10000]];

export default function Find() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [budget, setBudget] = useState<number | null>(null);
  const run = useMutation({ mutationFn: (v: { query: string; answered: boolean; budget: number | null }): Promise<FindResponse> => LIVE ? api<FindResponse>('/api/find/find', { body: v }) : findApi(v.query, v.answered) });
  const go = (q: string, answered: boolean) => { setQuery(q); run.mutate({ query: q, answered, budget }); };
  const startOver = () => { setText(''); setQuery(''); setBudget(null); run.reset(); };
  // "Describe it instead" from search hands the typed words over.
  const { q: prefill } = useLocalSearchParams<{ q?: string }>();
  useEffect(() => { if (prefill) { setText(prefill); setQuery(''); run.reset(); router.setParams({ q: '' }); } }, [prefill]);
  const res = run.data;
  const q = res?.view === 'questions' ? res.flow?.first : null;
  // The budget the results on show were found with; a newly pressed chip changes nothing until the next search.
  const searched = run.variables?.budget ?? null;
  const usedBudget = res?.budget ?? searched;

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Find a gift</Text>
        <Text style={s.sub}>Describe who it's for, and we'll suggest pieces from our makers.</Text>
        <TextInput testID="find-input" value={text} onChangeText={setText} multiline placeholder="A gift for my dad who loves coffee…" placeholderTextColor={colors.muted} style={s.input} />
        {LIVE ? (
          <View style={s.chips}>
            {BUDGETS.map(([label, value]) => (
              <Pressable key={label} testID={`budget-${value ?? 'any'}`} accessibilityState={{ selected: budget === value }} style={[s.chip, budget === value && s.chipOn]} onPress={() => setBudget(value)}>
                <Text style={[s.chipText, budget === value && { color: colors.cream }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
        {res && budget !== searched ? <Text style={s.muted}>Budget changed. Press Find gifts to search again with it.</Text> : null}
        <Button title="Find gifts" disabled={text.trim().length < 3} loading={run.isPending && !query.includes('|')} onPress={() => go(text.trim(), false)} style={{ marginTop: 12 }} />

        {run.isPending ? <View style={{ marginTop: 32, alignItems: 'center' }}><ActivityIndicator color={colors.gold} /><Text style={s.muted}>Looking through the collection…</Text></View> : null}
        {run.error ? <ErrorRetry message={(run.error as Error).message} onRetry={() => go(query, res?.view === 'results')} /> : null}

        {q && !run.isPending ? (
          <View style={{ marginTop: 28 }}>
            <Text style={s.q}>{q.question}</Text>
            {q.why ? <Text style={s.muted}>{q.why}</Text> : null}
            <View style={s.chips}>
              {q.options.map(o => <Pressable key={o.label} style={s.chip} onPress={() => go(`${query} ${o.add_text}`, true)} testID={`opt-${o.label}`}><Text style={s.chipText}>{o.label}</Text></Pressable>)}
              <Pressable style={[s.chip, { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.sand }]} onPress={() => go(query, true)}><Text style={s.chipText}>Skip</Text></Pressable>
            </View>
          </View>
        ) : null}

        {res?.view === 'results' && !run.isPending ? (
          <View style={{ marginTop: 28 }}>
            <Text style={s.q}>{res.heading ?? 'Our suggestions'}</Text>
            {res.error ? <Text style={s.muted}>{res.error}</Text> : null}
            {(res.results ?? []).map((r, i) => (
              <View key={r.id}>
              <Pressable style={s.card} onPress={() => router.push(r.slug ? `/product/${r.slug}` : `/product/id:${r.id}`)} testID={`result-${r.id}`}>
                <Image source={imgSource(r.image.startsWith('http') ? r.image : `/api/find/${r.image}`)} style={s.thumb} contentFit="cover" />
                <View style={{ flex: 1 }}>
                  <Text style={s.brand}>{r.brand}</Text>
                  <Text style={s.name} numberOfLines={2}>{r.title}</Text>
                  <Text style={s.price}>{r.price ? formatINR(r.price) : 'Price on request'}</Text>
                  <Text style={s.line} numberOfLines={3}>{r.line}</Text>
                </View>
              </Pressable>
              {LIVE && i === 0 ? <HamperPicture query={query} productId={r.id} /> : null}
              </View>
            ))}
            <View style={s.chips}>
              {[...(res.refine ?? []), ...(res.vibes ?? [])].map(c => <Pressable key={c.label} style={s.chip} onPress={() => go(c.query, true)}><Text style={s.chipText}>{c.label}</Text></Pressable>)}
            </View>
            {LIVE && res.results?.length ? (
              <AiHampers key={`${res.query || query}|${usedBudget}`} request={res.query || query} budget={usedBudget} productIds={res.results.map(r => r.id).slice(0, 12)} />
            ) : null}
          </View>
        ) : null}

        {text || res ? <Pressable onPress={startOver} testID="find-start-over" style={s.startOver}><Text style={s.startOverText}>Start over</Text></Pressable> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 34, color: colors.ink },
  sub: { fontFamily: fonts.sans, color: colors.muted, marginTop: 4, marginBottom: 16, fontSize: 15 },
  input: { minHeight: 90, padding: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.sand, borderRadius: 4, fontFamily: fonts.sans, fontSize: 16, color: colors.ink, textAlignVertical: 'top' },
  muted: { fontFamily: fonts.sans, color: colors.muted, marginTop: 6 },
  q: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, backgroundColor: colors.sand },
  chipOn: { backgroundColor: colors.ink },
  startOver: { alignSelf: 'center', marginTop: 20, padding: 8 },
  startOverText: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, textDecorationLine: 'underline' },
  chipText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  card: { flexDirection: 'row', gap: 12, marginTop: 14, padding: 10, backgroundColor: colors.card, borderRadius: 4, borderWidth: 1, borderColor: colors.sand },
  thumb: { width: 96, height: 120, borderRadius: 3, backgroundColor: colors.sand },
  brand: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 0.8, color: colors.muted, textTransform: 'uppercase' },
  name: { fontFamily: fonts.sans, fontSize: 15, color: colors.ink, marginTop: 2 },
  price: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink, marginTop: 3 },
  line: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 4 },
});
