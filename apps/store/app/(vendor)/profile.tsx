import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, Switch, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { ActionButton, Body, Button, Card, ErrorRetry, Input, Section, Skeleton, Title, LegalLinks } from '@tgc/ui';

const KEYS = [
  'contact_name', 'contact_phone', 'notify_email', 'brand_name', 'full_legal_name', 'logo_url', 'instagram_handle',
  'processing_days', 'return_days', 'returns_email', 'returns_phone',
  'billing_street', 'billing_city', 'billing_state', 'billing_pin', 'billing_country',
] as const;
const LABELS: Record<string, string> = {
  contact_name: 'Contact name', contact_phone: 'Contact phone', notify_email: 'Order notification email', brand_name: 'Brand name',
  full_legal_name: 'Full legal business name', logo_url: 'Logo URL', instagram_handle: 'Instagram handle',
  processing_days: 'Standard processing days', return_days: 'Return window (days)',
  returns_email: 'Returns email', returns_phone: 'Returns phone',
  billing_street: 'Billing street', billing_city: 'Billing city', billing_state: 'Billing state',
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
  const [acceptsQueries, setAcceptsQueries] = useState(false);
  const [acceptsCustom, setAcceptsCustom] = useState(false);
  const [lowStock, setLowStock] = useState(false);
  const [editBank, setEditBank] = useState(false);
  const [bankHolder, setBankHolder] = useState('');
  const [bankAcc, setBankAcc] = useState('');
  const [bankIfsc, setBankIfsc] = useState('');
  const [bankName, setBankName] = useState('');
  const [reason, setReason] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [cur, setCur] = useState('');
  const [nw, setNw] = useState('');

  useEffect(() => {
    if (q.data) {
      const d: any = q.data;
      setF(Object.fromEntries(KEYS.map((k) => [k, String(d[k] ?? '')])));
      setAcceptsReturns(!!d.accepts_returns);
      setAcceptsQueries(!!d.accepts_customer_queries);
      setAcceptsCustom(!!d.accepts_custom_orders);
      setLowStock(!!d.low_stock_alerts);
      setBankName(d.bank_name ?? '');
    }
  }, [q.data]);

  const save = useMutation({
    mutationFn: () => {
      const payload: Record<string, unknown> = {
        ...f,
        accepts_returns: acceptsReturns,
        accepts_customer_queries: acceptsQueries,
        accepts_custom_orders: acceptsCustom,
        low_stock_alerts: lowStock,
      };
      if (editBank) {
        if (bankHolder.trim()) payload.account_name = bankHolder.trim();
        if (bankAcc.trim()) payload.account_number = bankAcc.replace(/\D/g, '');
        if (bankIfsc.trim()) payload.ifsc = bankIfsc.trim().toUpperCase();
        if (bankName.trim()) payload.bank_name = bankName.trim();
      }
      return storeApi.patchVendor(vid, payload);
    },
    onSuccess: () => {
      setBankHolder(''); setBankAcc(''); setBankIfsc(''); setEditBank(false);
      qc.invalidateQueries({ queryKey: ['vendor', vid] });
      Alert.alert('Saved', 'Your profile and encrypted settings have been updated.');
    },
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
  const maskedBank = d.has_account_number
    ? `Account ••••${d.account_number_last4 || '****'}${d.ifsc_masked ? ` · ${d.ifsc_masked}` : ''}${d.bank_name ? ` · ${d.bank_name}` : ''}`
    : 'No payout bank account saved yet';

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Title style={{ fontSize: 22 }}>{d.brand_name}</Title>
      <Body muted style={{ marginBottom: 16 }}>{user!.email} · {d.status}</Body>

      <Section title="Customer queries and custom orders">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Body>Allow product queries from customers</Body>
            <Body muted style={{ fontSize: 12 }}>Receive pre-purchase questions on your products (personal phone numbers stay hidden).</Body>
          </View>
          <Switch testID="profile.accepts_queries" value={acceptsQueries} onValueChange={setAcceptsQueries} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Body>Accept bespoke custom gift requests</Body>
            <Body muted style={{ fontSize: 12 }}>Only opted-in brands receive bespoke gift brief notifications.</Body>
          </View>
          <Switch testID="profile.accepts_custom" value={acceptsCustom} onValueChange={setAcceptsCustom} />
        </View>
      </Section>

      <Section title="Brand, contact and fulfilment">
        {KEYS.map((k) => (
          <Input key={k} label={LABELS[k]} value={f[k] ?? ''} onChangeText={(v) => setF({ ...f, [k]: v })}
            autoCapitalize={/email|url/.test(k) ? 'none' : 'sentences'}
            keyboardType={/phone/.test(k) ? 'phone-pad' : /days|pin/.test(k) ? 'number-pad' : /email/.test(k) ? 'email-address' : 'default'} />
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          <Body>Accepts returns</Body><Switch testID="profile.accepts_returns" value={acceptsReturns} onValueChange={setAcceptsReturns} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
          <Body>Low-stock alerts</Body><Switch testID="profile.low_stock" value={lowStock} onValueChange={setLowStock} />
        </View>
        <ActionButton testID="profile.save" title="Save profile" onPress={() => save.mutate()} loading={save.isPending} />
      </Section>

      <Section title="Payout and bank details (Encrypted)">
        <Card style={{ marginBottom: 10 }}>
          <Body style={{ fontWeight: '700', marginBottom: 4 }}>AES / Fernet Encrypted at Rest</Body>
          <Body muted style={{ fontSize: 12, marginBottom: 8 }}>
            Your bank account number, IFSC, and holder name are encrypted in our database and masked on screen. They are used strictly for automated TGC vendor payouts.
          </Body>
          <View testID="profile.masked_bank"><Body style={{ fontWeight: '600' }}>{maskedBank}</Body></View>
        </Card>
        {!editBank ? (
          <Button testID="profile.edit_bank" title="Update bank details" kind="ghost" onPress={() => setEditBank(true)} />
        ) : (
          <>
            <Input label="Account holder name (blank keeps current)" value={bankHolder} onChangeText={setBankHolder} />
            <Input label="New account number (9–18 digits)" value={bankAcc} onChangeText={(v) => setBankAcc(v.replace(/\D/g, ''))} keyboardType="number-pad" secureTextEntry />
            <Input label="IFSC code (e.g. HDFC0001234)" value={bankIfsc} onChangeText={(v) => setBankIfsc(v.toUpperCase())} autoCapitalize="characters" />
            <Input label="Bank name" value={bankName} onChangeText={setBankName} />
            <ActionButton testID="profile.save_bank" title="Save encrypted bank details" onPress={() => save.mutate()} loading={save.isPending} />
          </>
        )}
      </Section>

      <Section title="Catalogue and imports">
        <Button title="How your catalogue reaches us" kind="ghost" onPress={() => router.push('/catalogue-source')} />
        <Button testID="profile.brand_page" title="Brand page and Instagram" kind="ghost" onPress={() => router.push('/brand-page')} style={{ marginTop: 8 }} />
        <Button testID="profile.video" title="Video to products" kind="ghost" onPress={() => router.push('/video-to-products')} style={{ marginTop: 8 }} />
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
      <LegalLinks />
    </ScrollView>
  );
}
