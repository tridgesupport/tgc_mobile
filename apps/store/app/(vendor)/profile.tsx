import React, { useEffect, useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { Body, Button, ErrorRetry, Input, Skeleton, Title } from '@tgc/ui';

export default function Profile() {
  const { user, logout } = useAuth();
  const vid = user!.vendor_id!;
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['vendor', vid], queryFn: () => storeApi.vendor(vid) });
  const [f, setF] = useState({ contact_name: '', contact_phone: '', notify_email: '' });
  const [reason, setReason] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  useEffect(() => {
    if (q.data) {
      setF({
        contact_name: q.data.contact_name ?? '', contact_phone: q.data.contact_phone ?? '', notify_email: q.data.notify_email ?? '',
      });
    }
  }, [q.data]);
  const save = useMutation({
    mutationFn: () => storeApi.patchVendor(vid, f),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['vendor', vid] }); Alert.alert('Saved'); },
    onError: (e: Error) => Alert.alert('Could not save', e.message),
  });
  const del = useMutation({
    mutationFn: () => storeApi.deleteAccount(reason.trim()),
    onSuccess: () => logout(),
    onError: (e: Error) => Alert.alert('Could not delete', e.message),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Title style={{ fontSize: 22 }}>{q.data!.brand_name}</Title>
      <Body muted style={{ marginBottom: 16 }}>{user!.email}</Body>
      <Input label="Contact name" value={f.contact_name} onChangeText={(v) => setF({ ...f, contact_name: v })} />
      <Input label="Contact phone" value={f.contact_phone} keyboardType="phone-pad" onChangeText={(v) => setF({ ...f, contact_phone: v })} />
      <Input label="Notification email" value={f.notify_email} autoCapitalize="none" keyboardType="email-address" onChangeText={(v) => setF({ ...f, notify_email: v })} />
      <Button title="Save" onPress={() => save.mutate()} loading={save.isPending} />
      <Button title="Log out" kind="ghost" onPress={() => logout()} style={{ marginTop: 12 }} />
      <Title style={{ fontSize: 18, marginTop: 32 }}>Delete account</Title>
      {!confirmDel ? (
        <Button title="Delete my account" kind="ghost" onPress={() => setConfirmDel(true)} />
      ) : (
        <>
          <Body muted>This removes your store and products. Tell us why:</Body>
          <Input placeholder="Reason" value={reason} onChangeText={setReason} multiline />
          <Button title="Permanently delete" kind="danger" disabled={reason.trim().length < 3} loading={del.isPending} onPress={() => del.mutate()} />
        </>
      )}
    </ScrollView>
  );
}
