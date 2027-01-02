import React, { useCallback, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, fonts, Button, ErrorRetry, Skeleton, radius } from '@tgc/ui';
import { PAD } from '../src/ui';
import { LIVE, SLOTS, builderApi, hamperApi } from '../src/api';
import { HamperCard } from '../src/AiHampers';
import { SignInPrompt } from '../src/live/SignInPrompt';
import DemoHamper from '../src/demo/DemoHamper';
import { useAuth } from '../src/session';

export default function Hamper() {
  return LIVE ? <Builder /> : <DemoHamper />;
}

/** Hampers in progress, a new one, and the ones already composed. */
function Builder() {
  const { user } = useAuth();
  const [budget, setBudget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const drafts = useQuery({ queryKey: ['builder', user?.email, 'drafts'], queryFn: builderApi.list, enabled: !!user, staleTime: 0 });
  const made = useQuery({
    queryKey: ['builder', user?.email, 'made'], queryFn: () => hamperApi.list('custom'), enabled: !!user, staleTime: 0,
    refetchInterval: q => (q.state.data?.some(h => h.status === 'generating') ? 4000 : false),
  });
  const reload = () => { drafts.refetch(); made.refetch(); };
  useFocusEffect(useCallback(() => { if (user) reload(); }, [user?.email])); // eslint-disable-line react-hooks/exhaustive-deps
  if (!user) return <SignInPrompt text="Sign in to compose your own hamper." />;

  const start = async () => {
    const rupees = Number(budget);
    setBusy(true); setError('');
    try {
      const d = await builderApi.create(rupees > 0 ? Math.min(rupees, 10_000_000) * 100 : null);
      router.push(`/build/${d.id}`);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const remove = (id: string) => Alert.alert('Delete this hamper?', 'Your choices will be lost.', [
    { text: 'Keep', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => { builderApi.remove(id).then(() => drafts.refetch()).catch(e => setError((e as Error).message)); } },
  ]);
  const failed = drafts.error ?? made.error;

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={s.h}>Compose your hamper</Text>
      <Text style={s.muted}>Pick one piece for each part of the hamper. Your choices are saved as you go.</Text>
      <TextInput style={s.input} value={budget} onChangeText={t => setBudget(t.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="Budget in ₹ (optional)" placeholderTextColor={colors.muted} testID="builder-budget" />
      <Button title="Start a new hamper" loading={busy} onPress={start} testID="builder-new" />
      {error ? <Text style={s.error}>{error}</Text> : null}
      {failed ? <ErrorRetry message={(failed as Error).message} onRetry={reload} /> : null}
      {drafts.isLoading || made.isLoading ? <Skeleton count={2} /> : null}
      {drafts.data?.length ? <Text style={s.section}>In progress</Text> : null}
      {drafts.data?.map(d => (
        <View key={d.id} style={s.row}>
          <Pressable style={{ flex: 1 }} onPress={() => router.push(`/build/${d.id}`)} testID={`draft-${d.id}`}>
            <Text style={s.name}>{d.title || 'Untitled hamper'}</Text>
            <Text style={s.muted}>{SLOTS.filter(x => d.slots[x.role]).length} of {SLOTS.length} parts</Text>
          </Pressable>
          <Pressable hitSlop={10} onPress={() => remove(d.id)} testID={`draft-delete-${d.id}`}><Text style={s.link}>Delete</Text></Pressable>
        </View>
      ))}
      {made.data?.length ? <Text style={s.section}>Your composed hampers</Text> : null}
      {made.data?.map(h => <HamperCard key={h.id} h={h} openable={h.status !== 'generating'} />)}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  h: { fontFamily: fonts.serif, fontSize: 32, color: colors.ink },
  section: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink, marginTop: 28 },
  muted: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 4 },
  input: { marginVertical: 14, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 10, fontFamily: fonts.sans, fontSize: 15, color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  name: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink },
  link: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.muted },
  error: { fontFamily: fonts.sans, fontSize: 14, color: colors.danger, marginTop: 8 },
});
