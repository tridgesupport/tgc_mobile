import React, { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { Stack } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, showToast } from '@tgc/core';
import { ActionButton, Badge, Body, Button, Card, ErrorRetry, Input, Row, Section, Skeleton, fonts, Toggle } from '@tgc/ui';

export default function ApiKeys() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['api-keys'], queryFn: storeApi.apiKeys, staleTime: 30_000 });
  const [label, setLabel] = useState('');
  const [creds, setCreds] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const create = useMutation({
    mutationFn: () => storeApi.createApiKey(label.trim(), creds),
    onSuccess: (r) => { setShown(r.api_key); setLabel(''); qc.invalidateQueries({ queryKey: ['api-keys'] }); },
    onError: (e: Error) => Alert.alert('Could not create key', e.message),
  });
  const revoke = useMutation({
    mutationFn: (id: string) => storeApi.revokeApiKey(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['api-keys'] }), onError: (e: Error) => Alert.alert('Could not revoke', e.message),
  });
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'API keys' }} />
      <Section title="Generate a key">
        <Input label="Label" value={label} onChangeText={setLabel} />
        <Row style={{ justifyContent: 'space-between' }}><Body>Can read vendor credentials</Body><Toggle value={creds} onValueChange={setCreds} /></Row>
        <ActionButton title="Generate" disabled={label.trim().length < 2} loading={create.isPending} onPress={() => create.mutate()} />
        {shown && (
          <Card style={{ marginTop: 10 }}>
            <Body style={{ fontFamily: fonts.sansMedium }}>Copy this now — it is shown only once</Body>
            <Body>{shown}</Body>
            <Button title="Copy" kind="ghost" onPress={async () => { await Clipboard.setStringAsync(shown); showToast('Copied'); }} />
            <Button title="Done" kind="ghost" onPress={() => setShown(null)} />
          </Card>
        )}
      </Section>
      {q.isLoading && <Skeleton count={2} />}
      {q.isError && !q.data && <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />}
      {(q.data?.items ?? []).map((k: any) => (
        <Card key={k.id} style={{ marginBottom: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontFamily: fonts.sansMedium }}>{k.label}</Body>
            <Badge text={k.is_active ? 'Active' : 'Revoked'} tone={k.is_active ? 'ok' : 'neutral'} />
          </Row>
          <Body muted>Created {String(k.created_at).slice(0, 10)} · last used {k.last_used_at ? String(k.last_used_at).slice(0, 10) : 'never'}{k.can_read_credentials ? ' · credentials' : ''}</Body>
          {k.is_active ? <ActionButton title="Revoke" kind="danger" onPress={() => Alert.alert('Revoke key?', k.label, [{ text: 'Cancel', style: 'cancel' }, { text: 'Revoke', style: 'destructive', onPress: () => revoke.mutate(k.id) }])} /> : null}
        </Card>
      ))}
    </ScrollView>
  );
}
