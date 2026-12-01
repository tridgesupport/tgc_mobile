import React, { useEffect, useState } from 'react';
import { ScrollView, FlatList, View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useMutation } from '@tanstack/react-query';
import { colors, fonts, Button, ErrorRetry, formatINR } from '@tgc/ui';
import { api, imgSource, LIVE } from '../../src/api';
import { findApi } from '../../src/mock/api';
import { PAD } from '../../src/ui';
import { router, useLocalSearchParams } from 'expo-router';
import { AiHampers } from '../../src/AiHampers';
import { BriefCard } from '../../src/BriefCard';

type Option = { label: string; add_text: string };
type Question = { slot: string; question: string; why?: string; options: Option[] };
type Result = { id: string; slug?: string; title: string; brand: string; price: number | null; image: string; details?: string };
type FindResponse = { view: 'questions' | 'results' | string; flow?: { base: string; message: string; first: Question }; results?: Result[]; parts?: Result[]; spare?: Result[]; heading?: string; note?: string; error?: string; plan_note?: string; gone?: string[]; query?: string; budget?: number | null; refine?: { label: string; query: string }[]; vibes?: { label: string; query: string }[] };

// The website's budget buttons.
const BUDGETS: [string, number | null][] = [['Any', null], ['Under ₹1,000', 1000], ['Under ₹2,500', 2500], ['Under ₹5,000', 5000], ['Under ₹10,000', 10000]];

// The website's rule for splitting ready-made hampers from single pieces.
const isHamper = (r: Result) => /\bhampers?\b/i.test(r.title) || /\*\*Category:\*\*[^\n]*hamper/i.test(r.details ?? '');

/** One sideways-scrolling row of results. */
function Row({ items, testID }: { items: Result[]; testID: string }) {
  return (
    <FlatList horizontal testID={testID} data={items} keyExtractor={r => r.id} showsHorizontalScrollIndicator={false}
      style={s.row} contentContainerStyle={s.rowContent}
      renderItem={({ item: r }) => (
        <Pressable style={s.card} onPress={() => router.push(r.slug ? `/product/${r.slug}` : `/product/id:${r.id}`)} testID={`result-${r.id}`}>
          <Image source={imgSource(r.image.startsWith('http') ? r.image : `/api/find/${r.image}`)} style={s.thumb} contentFit="contain" />
          <Text style={s.brand} numberOfLines={1}>{r.brand}</Text>
          <Text style={s.name} numberOfLines={2}>{r.title}</Text>
          <Text style={s.price}>{r.price ? formatINR(r.price) : 'Price on request'}</Text>
        </Pressable>
      )} />
  );
}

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
  // A brief with several needs comes back "grouped" (a gift set plus more ideas); both go into the same rows.
  const grouped = res?.view === 'grouped';
  const shown = grouped || res?.view === 'results';
  const results = grouped ? [...(res?.parts ?? []), ...(res?.spare ?? [])] : res?.results ?? [];
  const matched = results.filter(r => !isHamper(r));
  const hampers = results.filter(isHamper);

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
        {run.error ? <ErrorRetry message={(run.error as Error).message} onRetry={() => go(query, shown)} /> : null}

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

        {shown && !run.isPending ? (
          <View style={{ marginTop: 28 }}>
            {matched.length ? <Text style={s.eyebrow}>{matched.length} piece{matched.length === 1 ? '' : 's'} for you</Text> : null}
            <Text style={s.q}>{res?.heading ?? (res?.parts?.length ? 'A gift set for your request' : 'Our suggestions')}</Text>
            {res?.error ? <Text style={s.muted}>{res.error}</Text> : null}
            {[...(res?.gone ?? []), res?.plan_note].filter(Boolean).map(m => <Text key={m} style={s.muted}>{m}</Text>)}
            {matched.length ? <Row items={matched} testID="find-matched" /> : null}
            <View style={s.chips}>
              {[...(res?.refine ?? []), ...(res?.vibes ?? [])].map(c => <Pressable key={c.label} style={s.chip} onPress={() => go(c.query, true)}><Text style={s.chipText}>{c.label}</Text></Pressable>)}
            </View>
            {hampers.length ? (
              <View testID="find-ready-made" style={s.section}>
                <Text style={s.eyebrow}>{hampers.length} ready-made</Text>
                <Text style={s.q}>Hampers that match</Text>
                <Text style={s.muted}>Complete hampers, ready to give as they are.</Text>
                <Row items={hampers} testID="find-ready-made-row" />
              </View>
            ) : null}
            {LIVE && results.length ? (
              <AiHampers key={`${res?.query || query}|${usedBudget}`} request={res?.query || query} budget={usedBudget} productIds={results.map(r => r.id).slice(0, 12)} />
            ) : null}
          </View>
        ) : null}

        {LIVE && !run.isPending ? <BriefCard /> : null}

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
  eyebrow: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 0.8, color: colors.muted, textTransform: 'uppercase', marginBottom: 2 },
  section: { marginTop: 32 },
  row: { marginHorizontal: -PAD, marginTop: 14 },
  rowContent: { paddingHorizontal: PAD, gap: 10 },
  card: { width: 160, padding: 8, backgroundColor: colors.card, borderRadius: 4, borderWidth: 1, borderColor: colors.sand },
  thumb: { width: '100%', aspectRatio: 4 / 5, borderRadius: 3, backgroundColor: colors.sand },
  brand: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 0.8, color: colors.muted, textTransform: 'uppercase', marginTop: 8 },
  name: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink, marginTop: 2 },
  price: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink, marginTop: 3 },
});
