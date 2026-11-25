import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { ActionButton, Body, Button, ErrorRetry, Input, Section, Skeleton, Title } from '@tgc/ui';

const KEYS = [
  'contact_name', 'contact_phone', 'notify_email', 'brand_name', 'full_legal_name', 'logo_url', 'instagram_handle',
  'returns_email', 'returns_phone', 'billing_street', 'billing_city', 'billing_state', 'billing_pin', 'billing_country',
] as const;
const LABELS: Record<string, string> = {
  contact_name: 'Contact name', contact_phone: 'Contact phone', notify_email: 'Order notification email', brand_name: 'Brand name',
  full_legal_name: 'Full legal business name', logo_url: 'Logo URL', instagram_handle: 'Instagram handle', returns_email: 'Returns email',
  returns_phone: 'Returns phone', billing_street: 'Billing street', billing_city: 'Billing city', billing_state: 'Billing state',
  billing_pin: 'Billing PIN', billing_country: 'Billing country',
};

export default function Profile() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const vid = user!.vendor_id!;
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['vendor', vid], queryFn: () => storeApi.vendor(vid) });
  const [f, setF] = useState<Record<string, string>>({});
  const [acceptsReturns, setAcceptsReturns] = useState(false);
  const [lowStock, setLowStock] = useState(false);
  const [reason, setReason] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [cur, setCur] = useState('');
  const [nw, setNw] = useState('');

  useEffect(() => {
    if (q.data) {
      const d: any = q.data;
      setF(Object.fromEntries(KEYS.map((k) => [k, d[k] ?? ''])));
      setAcceptsReturns(!!d.accepts_returns);
      setLowStock(!!d.low_stock_alerts);
    }
  }, [q.data]);

  const save = useMutation({
    mutationFn: () => storeApi.patchVendor(vid, { ...f, accepts_returns: acceptsReturns, low_stock_alerts: lowStock } as any),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vendor', vid] }); Alert.alert('Saved'); },
    onError: (e: Error) => Alert.alert('Could not save', e.message),
  });
  const pw = useMutation({
    mutationFn: () => storeApi.changePassword(cur, nw),
    onSuccess: () => { setCur(''); setNw(''); Alert.alert('Password changed'); },
    onError: (e: Error) => Alert.alert('Could not change password', e.message),
  });
  const del = useMutation({
    mutationFn: () => storeApi.deleteAccount(reason.trim()),
    onSuccess: () => logout(),
    onError: (e: Error) => Alert.alert('Could not delete', e.message),
  });

  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const d: any = q.data;
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Title style={{ fontSize: 22 }}>{d.brand_name}</Title>
      <Body muted style={{ marginBottom: 16 }}>{user!.email} · {d.status}</Body>

      <Section title="Brand and contact">
        {KEYS.map((k) => (
          <Input key={k} label={LABELS[k]} value={f[k] ?? ''} onChangeText={(v) => setF({ ...f, [k]: v })}
            autoCapitalize={/email|url/.test(k) ? 'none' : 'sentences'} keyboardType={/phone/.test(k) ? 'phone-pad' : /email/.test(k) ? 'email-address' : 'default'} />
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          <Body>Accepts returns</Body><Switch value={acceptsReturns} onValueChange={setAcceptsReturns} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          <Body>Low-stock alerts</Body><Switch value={lowStock} onValueChange={setLowStock} />
        </View>
        <ActionButton title="Save" onPress={() => save.mutate()} loading={save.isPending} />
      </Section>

      <Section title="Catalogue and imports">
        <Button title="How your catalogue reaches us" kind="ghost" onPress={() => router.push('/catalogue-source')} />
        <Body muted style={{ marginTop: 8, fontSize: 12 }}>Bank details are masked for your safety. To change them, contact the TGC team.</Body>
      </Section>

      <Section title="Change password">
        <Input label="Current password" value={cur} onChangeText={setCur} secureTextEntry />
        <Input label="New password (8+ characters)" value={nw} onChangeText={setNw} secureTextEntry />
        <ActionButton title="Change password" onPress={() => pw.mutate()} disabled={!cur || nw.length < 8} loading={pw.isPending} />
      </Section>

      <Button title="Log out" kind="ghost" onPress={() => logout()} style={{ marginTop: 12 }} />
      <Title style={{ fontSize: 18, marginTop: 32 }}>Delete account</Title>
      {!confirmDel ? (
        <Button title="Delete my account" kind="ghost" onPress={() => setConfirmDel(true)} />
      ) : (
        <>
          <Body muted>This removes your store and products. Tell us why:</Body>
          <Input placeholder="Reason" value={reason} onChangeText={setReason} multiline />
          <ActionButton title="Permanently delete" kind="danger" disabled={reason.trim().length < 3} loading={del.isPending} onPress={() => del.mutate()} />
        </>
      )}
    </ScrollView>
  );
}
