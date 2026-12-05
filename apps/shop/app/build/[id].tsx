import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { colors, fonts, Button, ErrorRetry, Skeleton, formatINR } from '@tgc/ui';
import { PAD } from '../../src/ui';
import { ApiError, BuilderProduct, DraftDetails, SLOTS, SlotRole, Slots, builderApi, imgSource } from '../../src/api';
import { SignInPrompt } from '../../src/live/SignInPrompt';
import { useAuth } from '../../src/session';

const rupees = (paise: number) => formatINR(paise / 100);

export default function BuildScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  // Read fresh on every visit: the same draft can be edited on the website.
  const q = useQuery({ queryKey: ['builder', user?.email, 'draft', id], queryFn: () => builderApi.get(id), enabled: !!user, staleTime: 0, gcTime: 0 });
  if (!user) return <SignInPrompt text="Sign in to see this hamper." />;
  if (!q.data) return <View style={{ padding: PAD }}>{q.error ? <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} /> : <Skeleton height={90} count={4} />}</View>;
  return <Editor key={id} data={q.data} />;
}

function Editor({ data }: { data: DraftDetails }) {
  const { draft } = data;
  const { user } = useAuth();
  const client = useQueryClient();
  const [slots, setSlots] = useState<Slots>(draft.slots);
  const [chosen, setChosen] = useState(data.products);
  const [saved, setSaved] = useState<'saved' | 'saving' | 'error'>('saved');
  const [picking, setPicking] = useState<SlotRole | null>(null);
  const [review, setReview] = useState<DraftDetails['check'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Saves go one after another, so an older choice can never overwrite a newer one.
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const latest = useRef(slots);

  useEffect(() => { if (draft.status === 'saved' && draft.hamperId) router.replace(`/ai-hamper/${draft.hamperId}`); }, [draft.status, draft.hamperId]);

  const persist = (next: Slots) => {
    latest.current = next;
    setSaved('saving');
    queue.current = queue.current.then(() => builderApi.patch(draft.id, next))
      .then(() => { if (latest.current === next) setSaved('saved'); return true; })
      .catch(() => { if (latest.current === next) setSaved('error'); return false; });
  };
  const pick = (role: SlotRole, p: BuilderProduct | null) => {
    const next = { ...slots, [role]: p?.id ?? null };
    if (p) setChosen(c => ({ ...c, [p.id]: p }));
    setSlots(next); setPicking(null); setError('');
    persist(next);
  };

  const priceOf = (role: SlotRole) => chosen[slots[role] ?? '']?.pricePaise ?? 0;
  const total = SLOTS.reduce((n, x) => n + priceOf(x.role), 0);
  const remaining = draft.budgetPaise != null ? draft.budgetPaise - total : null;

  /** Waits for the last save, then asks the server to check and price the draft. */
  const openReview = async () => {
    setBusy(true); setError('');
    try {
      if (!await queue.current) { persist(latest.current); if (!await queue.current) throw new Error('Your choices could not be saved. Try again.'); }
      const d = await builderApi.get(draft.id);
      setChosen(d.products); setReview(d.check);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const save = async () => {
    setBusy(true); setError('');
    try {
      const { hamperId } = await builderApi.save(draft.id);
      client.invalidateQueries({ queryKey: ['builder', user?.email] });
      router.replace(`/ai-hamper/${hamperId}`);
    } catch (e) {
      const reasons = e instanceof ApiError ? e.body?.errors : undefined;
      setError([(e as Error).message, ...(reasons ?? [])].join('\n')); setBusy(false);
    }
  };

  if (review) return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }}>
      <Text style={s.h}>Review your hamper</Text>
      <Text style={s.muted}>Total {rupees(review.totalPaise)}{review.budgetOk ? '' : ' · Above your budget'}</Text>
      {SLOTS.filter(x => slots[x.role]).map(x => {
        const p = chosen[slots[x.role]!];
        return (
          <View key={x.role} style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={s.eyebrow}>{x.label}</Text>
              <Text style={s.name}>{p ? p.name : 'No longer available'}</Text>
            </View>
            {p ? <Text style={s.name}>{rupees(p.pricePaise)}</Text> : null}
          </View>
        );
      })}
      {review.errors.map(e => <Text key={e} style={s.error}>{e}</Text>)}
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Button title={busy ? 'Making your hamper…' : 'Save hamper'} loading={busy} disabled={!review.ok} onPress={save} style={{ marginTop: 20 }} testID="builder-save" />
      <Button title="Keep editing" kind="ghost" disabled={busy} onPress={() => { setReview(null); setError(''); }} style={{ marginTop: 10 }} />
    </ScrollView>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }}>
      <Text style={s.h}>What shall go inside?</Text>
      <Text style={s.muted}>{saved === 'saving' ? 'Saving…' : saved === 'error' ? 'Could not save' : 'Saved'}</Text>
      {SLOTS.map(x => {
        const slotted = slots[x.role];
        const p = slotted ? chosen[slotted] : undefined;
        return (
          <View key={x.role} style={s.row}>
            {p?.imageUrl ? <Image source={imgSource(p.imageUrl)} style={s.thumb} contentFit="contain" /> : <View style={[s.thumb, s.hole]} />}
            <View style={{ flex: 1 }}>
              <Text style={s.eyebrow}>{x.label}{x.required ? ' · required' : ''}</Text>
              <Text style={s.name}>{p ? p.name : slotted ? 'No longer available' : x.hint}</Text>
              {p ? <Text style={s.muted}>{p.brand} · {rupees(p.pricePaise)}</Text> : null}
              <View style={s.actions}>
                <Pressable hitSlop={10} onPress={() => setPicking(x.role)} testID={`slot-${x.role}`}><Text style={s.link}>{slotted ? 'Change' : 'Add'}</Text></Pressable>
                {slotted ? <Pressable hitSlop={10} onPress={() => pick(x.role, null)} testID={`slot-remove-${x.role}`}><Text style={s.muted}>Remove</Text></Pressable> : null}
              </View>
            </View>
          </View>
        );
      })}
      <Text style={s.total}>Total {rupees(total)}</Text>
      {remaining != null ? <Text style={s.muted}>{remaining < 0 ? `${rupees(-remaining)} over your budget` : `${rupees(remaining)} left of ${rupees(draft.budgetPaise!)}`}</Text> : null}
      {error ? <Text style={s.error}>{error}</Text> : null}
      <Button title="Review hamper" loading={busy} onPress={openReview} style={{ marginTop: 16 }} testID="builder-review" />
      <Button title="Would you like help? Ask our makers" kind="ghost" onPress={() => router.push({
        pathname: '/bespoke/new',
        params: {
          title: draft.title || 'A hamper made for them',
          brief: ['I am building a hamper and would like help.', ...Object.values(slots).flatMap(id => (id && chosen[id] ? [chosen[id].name] : []))].join('\n'),
          budgetMax: draft.budgetPaise ? String(Math.round(draft.budgetPaise / 100)) : '',
        },
      })} style={{ marginTop: 10 }} testID="builder-ask-maker" />
      {picking ? <Picker role={picking} max={remaining != null ? remaining + priceOf(picking) : null} onPick={p => pick(picking, p)} onClose={() => setPicking(null)} /> : null}
    </ScrollView>
  );
}

function Picker({ role, max, onPick, onClose }: { role: SlotRole; max: number | null; onPick: (p: BuilderProduct) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [within, setWithin] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSearch(text.trim()), 250); return () => clearTimeout(t); }, [text]);
  const cap = within ? max : null;
  const list = useQuery({ queryKey: ['builder-options', role, search, cap], queryFn: () => builderApi.options(role, search, cap) });
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.cream }}>
        <View style={{ padding: PAD, gap: 10 }}>
          <View style={s.head}>
            <Text style={s.h}>{SLOTS.find(x => x.role === role)!.label}</Text>
            <Pressable hitSlop={12} onPress={onClose} testID="picker-close"><Text style={s.link}>Close</Text></Pressable>
          </View>
          <TextInput style={s.input} value={text} onChangeText={setText} placeholder="Search" placeholderTextColor={colors.muted} testID="picker-search" />
          {max != null ? <View style={s.head}><Text style={s.muted}>Only show what fits my budget</Text><Switch value={within} onValueChange={setWithin} /></View> : null}
        </View>
        <FlatList
          data={list.data ?? []} keyExtractor={p => p.id} numColumns={2} keyboardShouldPersistTaps="handled"
          columnWrapperStyle={{ gap: 10 }} contentContainerStyle={{ paddingHorizontal: PAD, paddingBottom: PAD, gap: 10 }}
          ListEmptyComponent={list.error ? <ErrorRetry message="Could not load products." onRetry={() => list.refetch()} />
            : list.isLoading ? <Skeleton count={3} /> : <Text style={s.muted}>Nothing matches. Try a different search.</Text>}
          renderItem={({ item: p }) => (
            <Pressable style={s.option} onPress={() => onPick(p)} testID={`option-${p.slug}`}>
              {p.imageUrl ? <Image source={imgSource(p.imageUrl)} style={s.optionImg} contentFit="contain" /> : <View style={s.optionImg} />}
              <Text style={s.name} numberOfLines={2}>{p.name}</Text>
              <Text style={s.muted}>{rupees(p.pricePaise)}</Text>
            </Pressable>
          )} />
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
  muted: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginTop: 2 },
  eyebrow: { fontFamily: fonts.sans, fontSize: 11, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  name: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink, marginTop: 2 },
  link: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  total: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink, marginTop: 16 },
  error: { fontFamily: fonts.sans, fontSize: 13, color: colors.danger, marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.sand },
  thumb: { width: 72, height: 72, borderRadius: 4, backgroundColor: colors.sand },
  hole: { backgroundColor: 'transparent', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.muted },
  actions: { flexDirection: 'row', gap: 20, marginTop: 6 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  input: { borderWidth: 1, borderColor: colors.sand, borderRadius: 4, backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.sans, fontSize: 15, color: colors.ink },
  option: { flex: 1, maxWidth: '49%', padding: 6, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.sand, borderRadius: 4 },
  optionImg: { width: '100%', aspectRatio: 0.8, borderRadius: 3, backgroundColor: colors.sand },
});
