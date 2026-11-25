import React, { useEffect, useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { Stack } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { ActionButton, Body, Input, Section, Segmented, Skeleton } from '@tgc/ui';

export default function Pages() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['pages'], queryFn: storeApi.pages, staleTime: 60_000 });
  const [slug, setSlug] = useState('');
  const [html, setHtml] = useState('');
  const slugs = Object.keys(q.data ?? {});
  useEffect(() => { if (!slug && slugs.length) setSlug(slugs[0]); }, [slugs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (slug && q.data?.[slug]) setHtml(q.data[slug].content || ''); }, [slug, q.data]);
  const done = () => { qc.invalidateQueries({ queryKey: ['pages'] }); Alert.alert('Saved'); };
  const save = useMutation({ mutationFn: () => storeApi.savePage(slug, html), onSuccess: done, onError: (e: Error) => Alert.alert('Could not save', e.message) });
  const upload = useMutation({
    mutationFn: async () => {
      const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (r.canceled) return null;
      const f = r.assets[0];
      return storeApi.uploadPage(slug, { uri: f.uri, name: f.name, type: f.mimeType || 'application/octet-stream' });
    },
    onSuccess: (r) => r && done(), onError: (e: Error) => Alert.alert('Could not upload', e.message),
  });
  if (q.isLoading) return <Skeleton />;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Website pages' }} />
      <Segmented value={slug} onChange={setSlug} options={slugs.map((s) => ({ value: s, label: q.data![s].title || s }))} />
      <Section title="HTML content">
        <Body muted>Edit the page as plain HTML, or upload a .docx / .pdf / .html file to replace it.</Body>
        <Input value={html} onChangeText={setHtml} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 260, fontFamily: 'monospace', fontSize: 12 }} />
        <ActionButton title="Save page" loading={save.isPending} onPress={() => save.mutate()} />
        <ActionButton title="Upload file" kind="ghost" loading={upload.isPending} onPress={() => upload.mutate()} />
      </Section>
    </ScrollView>
  );
}
