import React, { useState } from 'react';
import { ScrollView, Text, View, Pressable, StyleSheet, Alert } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { colors, fonts, Button, Badge, EmptyState, ErrorRetry, Skeleton, radius } from '@tgc/ui';
import { addressApi } from '../api';
import { AddressDraft, cleanAddress, formatAddress } from '../address';
import { AddressForm, usePincode } from '../AddressForm';
import { PAD } from '../ui';
import { useAuth } from '../session';
import { useAddresses } from './queries';
import { SignInPrompt } from './SignInPrompt';

export default function LiveAddresses() {
  const { user } = useAuth();
  const q = useAddresses();
  const client = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<AddressDraft>({ kind: 'home' });
  const [err, setErr] = useState('');
  const pin = usePincode(draft, setDraft);
  const change = useMutation({
    mutationFn: (run: () => Promise<unknown>) => run(),
    onMutate: () => setErr(''),
    onError: (e: Error) => setErr(e.message),
    onSettled: () => client.invalidateQueries({ queryKey: ['addresses'] }),
  });

  if (!user) return <SignInPrompt text="Sign in to manage your addresses." />;
  if (q.isPending) return <Skeleton height={90} />;
  if (!q.data) return <ErrorRetry message={q.error?.message} onRetry={() => q.refetch()} />;

  const save = () => {
    const a = cleanAddress(draft);
    if (typeof a === 'string') { setErr(a); return; }
    change.mutate(() => addressApi.save(a), { onSuccess: () => { setDraft({ kind: 'home' }); setAdding(false); } });
  };
  const confirmRemove = (id: string) => Alert.alert('Remove this address?', undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => change.mutate(() => addressApi.remove(id)) },
  ]);

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 60, gap: 12 }} keyboardShouldPersistTaps="handled">
      {!q.data.length && !adding ? <EmptyState text="No saved addresses." /> : null}
      {q.data.map(a => (
        <View key={a.id} style={s.card}>
          <View style={s.row}><Text style={[s.n, { flex: 1 }]}>{a.label || a.address.recipientName}</Text>{a.isDefault ? <Badge text="Default" tone="ok" /> : null}</View>
          <Text style={s.m}>{a.address.recipientName} · {a.address.phone}</Text>
          <Text style={s.m}>{formatAddress(a.address)}</Text>
          <View style={[s.row, { marginTop: 6 }]}>
            {a.isDefault ? <View /> : <Pressable disabled={change.isPending} onPress={() => change.mutate(() => addressApi.makeDefault(a.id))} testID={`default-${a.id}`}><Text style={s.link}>Make default</Text></Pressable>}
            <Pressable disabled={change.isPending} onPress={() => confirmRemove(a.id)} testID={`rm-${a.id}`}><Text style={s.rm}>Remove</Text></Pressable>
          </View>
        </View>
      ))}
      {adding ? <AddressForm value={draft} onChange={setDraft} pin={pin} /> : null}
      {err ? <Text style={s.rm} testID="address-error">{err}</Text> : null}
      {adding
        ? <Button title="Save address" loading={change.isPending} disabled={pin.status !== 'ok'} onPress={save} />
        : <Button title="Add address" kind="ghost" onPress={() => { setErr(''); setAdding(true); }} />}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  card: { padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  n: { fontFamily: fonts.sansMedium, color: colors.ink, fontSize: 16 },
  m: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14 },
  link: { fontFamily: fonts.sansMedium, color: colors.ink, textDecorationLine: 'underline' },
  rm: { fontFamily: fonts.sansMedium, color: colors.danger },
});
