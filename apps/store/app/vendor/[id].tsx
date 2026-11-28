import React, { useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useJob } from '@tgc/core';
import { ActionButton, Badge, Body, Card, ErrorRetry, Field, Input, Row, Section, Segmented, Skeleton } from '@tgc/ui';
import { PullReview } from '../../components/PullReview';

const STATUSES = ['pending', 'active', 'paused', 'rejected', 'suspended'];
const addr = (o: any) => (o && typeof o === 'object' ? Object.values(o).filter(Boolean).join(', ') : o);
const mask = (s: any) => (s ? `••••${String(s).slice(-4)}` : '');

export default function VendorDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['vendor-details', id], queryFn: () => storeApi.vendorDetails(id), staleTime: 60_000 });
  const sum = useQuery({ queryKey: ['vendor-summary', id], queryFn: () => storeApi.vendorSummary(id), staleTime: 60_000 });
  const [status, setStatus] = useState('');
  const [fee, setFee] = useState('');
  const [notes, setNotes] = useState('');
  const [reveal, setReveal] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [driveUrl, setDriveUrl] = useState('');
  const job = useJob(jobId);
  const v = q.data;
  useEffect(() => {
    if (!v) return;
    setStatus(v.status || ''); setFee(v.tgc_platform_fee != null ? String(v.tgc_platform_fee) : ''); setNotes(v.notes || '');
  }, [v?.status, v?.tgc_platform_fee, v?.notes]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = useMutation({
    mutationFn: () => storeApi.patchVendorAdmin(id, {
      status: status || undefined, notes, tgc_platform_fee: fee.trim() === '' ? undefined : Number(fee),
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vendor-details', id] }); qc.invalidateQueries({ queryKey: ['vendors-all'] }); Alert.alert('Saved'); },
    onError: (e: Error) => Alert.alert('Could not save', e.message),
  });
  const pull = useMutation({
    mutationFn: () => storeApi.pullProducts(id), onSuccess: (r) => setJobId(r.job_id),
    onError: (e: Error) => Alert.alert('Could not start pull', e.message),
  });
  const drive = useMutation({
    mutationFn: () => storeApi.scrapeDrive(driveUrl.trim(), v?.brand_name || id, id),
    onSuccess: (r: any) => (r?.job_id ? setJobId(r.job_id) : Alert.alert('Drive pull', JSON.stringify(r).slice(0, 300))),
    onError: (e: Error) => Alert.alert('Could not pull from Drive', e.message),
  });

  if (q.isLoading) return <Skeleton count={3} />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const s = sum.data;
  const result = job.job?.status === 'done' ? job.job.result : null;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}>
      <Stack.Screen options={{ title: v.brand_name || 'Vendor' }} />
      {s && (
        <Row style={{ flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          <Badge text={`${s.products_live} live`} tone="ok" />
          <Badge text={`${s.orders_to_ship} to ship`} tone={s.orders_to_ship ? 'warn' : 'neutral'} />
          <Badge text={`${s.quality_issues} quality`} tone={s.quality_issues ? 'danger' : 'neutral'} />
          <Badge text={`${s.low_stock} low stock`} />
          <Badge text={`${s.bespoke_new} bespoke new`} />
        </Row>
      )}
      <Section title="Status, fee & notes">
        <Segmented value={status} onChange={setStatus} options={[...new Set([status, ...STATUSES].filter(Boolean))].map((x) => ({ value: x, label: x }))} />
        <Input label="Platform fee (%) — needed to activate" value={fee} onChangeText={setFee} keyboardType="numeric" />
        <Input label="Internal notes" value={notes} onChangeText={setNotes} multiline style={{ minHeight: 70 }} />
        <ActionButton title="Save" loading={save.isPending} onPress={() => save.mutate()} />
      </Section>
      <Section title="Contact">
        <Field label="Contact" value={v.contact_name} /><Field label="Email" value={v.contact_email} />
        <Field label="Phone" value={v.contact_phone} /><Field label="Store URL" value={v.store_url} />
        <Field label="Instagram" value={v.instagram_handle} />
      </Section>
      <Section title="Business">
        <Field label="Legal name" value={v.full_legal_name} /><Field label="PAN" value={v.pan} /><Field label="GST" value={v.gst} />
        <Field label="Billing address" value={addr(v.billing_address) || [v.billing_street, v.billing_city, v.billing_state, v.billing_pin || v.billing_pincode].filter(Boolean).join(', ')} />
      </Section>
      <Section title="Bank (AES / Fernet Encrypted at Rest)">
        <Field label="Bank" value={v.bank_name} />
        <Field label="Account holder" value={v.account_name || v.bank_account_name || v.account_holder} />
        <Field label="Account number" value={reveal ? (v.account_number || v.bank_account_number) : mask(v.account_number || v.bank_account_number)} />
        <Field label="IFSC" value={v.bank_ifsc || v.ifsc} />
        {(v.account_number || v.bank_account_number) ? <Pressable onPress={() => setReveal(!reveal)}><Body style={{ textDecorationLine: 'underline' }}>{reveal ? 'Hide' : 'Tap to reveal'}</Body></Pressable> : null}
      </Section>
      <Section title="Pull products">
        <ActionButton title="Pull products from store" loading={pull.isPending || job.running} onPress={() => pull.mutate()} />
        <Input label="Or Drive folder URL" value={driveUrl} onChangeText={setDriveUrl} autoCapitalize="none" />
        <ActionButton title="Pull from Drive" kind="ghost" disabled={!driveUrl.trim()} loading={drive.isPending} onPress={() => drive.mutate()} />
        {job.running && <Body muted>Pulling… this can take a few minutes.</Body>}
        {(job.job?.status === 'error' || job.error) && <Body style={{ color: 'crimson' }}>{job.job?.detail || job.error}</Body>}
      </Section>
      {result?.products?.length ? <PullReview products={result.products} brand={v.brand_name || id} vendorId={id} /> : null}
      <View />
    </ScrollView>
  );
}
