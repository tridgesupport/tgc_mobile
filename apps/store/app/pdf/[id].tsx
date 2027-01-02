import React, { useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { ActionButton, Badge, Body, Card, ErrorRetry, Input, ProductImage, Row, Sheet, Skeleton, Title, fonts } from '@tgc/ui';

export default function PdfImport() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['pdf-import', id], queryFn: () => storeApi.pdfImport(id), staleTime: 20_000 });
  const [edit, setEdit] = useState<{ page: number; products: any[] } | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ['pdf-import', id] }); qc.invalidateQueries({ queryKey: ['pdf-imports'] }); };
  const err = (t: string) => (e: Error) => Alert.alert(t, e.message);
  const decide = useMutation({
    mutationFn: (b: { decision: string; pages?: number[]; code?: string }) => storeApi.pdfDecision(id, b), onSuccess: refresh, onError: err('Could not save decision'),
  });
  const rerun = useMutation({ mutationFn: () => storeApi.pdfRerun(id), onSuccess: () => { Alert.alert('Re-run requested'); refresh(); }, onError: err('Could not re-run') });
  const now = useMutation({
    mutationFn: () => storeApi.pdfProcessNow(id),
    onSuccess: (r) => { Alert.alert(r.worker_running ? 'Processing now' : 'Queued', r.worker_running ? undefined : 'The worker is not running on this server, so it will be processed when it starts.'); refresh(); },
    onError: err('Could not process now'),
  });
  const save = useMutation({
    mutationFn: () => storeApi.pdfSavePage(id, edit!.page, edit!.products),
    onSuccess: () => { setEdit(null); refresh(); }, onError: err('Could not save page'),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const imp = q.data.import; const pages: any[] = q.data.pages ?? [];
  const setProd = (i: number, patch: any) => setEdit((e) => e && { ...e, products: e.products.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const header = (
    <View style={{ padding: 16 }}>
      <Stack.Screen options={{ title: imp.filename || imp.file_name || 'PDF import' }} />
      <Title style={{ fontSize: 20 }}>{imp.brand_name || imp.vendor_id}</Title>
      <Body muted>{imp.status} · {pages.length} pages</Body>
      {imp.brand_warning ? <Body style={{ color: 'crimson' }}>{String(imp.brand_warning)}</Body> : null}
      {(q.data.groups ?? []).map((g: any) => (
        <Card key={g.code} style={{ marginTop: 8 }}>
          <Body style={{ fontFamily: fonts.sansMedium }}>{g.label} · {g.pages.length} pages</Body>
          <Row>
            {['claude', 'reader', 'skip'].map((d) => (
              <View key={d} style={{ flex: 1 }}><ActionButton title={d === 'claude' ? 'Claude' : d === 'reader' ? 'Reader' : 'Skip'} kind="ghost" onPress={() => decide.mutate({ decision: d, code: g.code })} /></View>
            ))}
          </Row>
        </Card>
      ))}
      <ActionButton title="Re-run import" kind="ghost" loading={rerun.isPending} onPress={() => rerun.mutate()} />
      <ActionButton testID="pdf.process_now" title="Process now" kind="ghost" loading={now.isPending} disabled={imp.status === 'processing'} onPress={() => now.mutate()} />
    </View>
  );
  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={pages} keyExtractor={(p) => String(p.page_no)} ListHeaderComponent={header} initialNumToRender={8}
        contentContainerStyle={{ paddingBottom: 24 }}
        renderItem={({ item: p }) => (
          <Card style={{ marginHorizontal: 16, marginBottom: 10 }}>
            <Row>
              <ProductImage uri={p.image_url || p.image} size={64} />
              <View style={{ flex: 1 }}>
                <Body style={{ fontFamily: fonts.sansMedium }}>Page {p.page_no}</Body>
                <Row style={{ flexWrap: 'wrap', gap: 4 }}>
                  <Badge text={p.decision || 'ok'} />
                  {(p.issue_codes || []).map((c: string) => <Badge key={c} text={(q.data.labels || {})[c] || c} tone="warn" />)}
                </Row>
                <Body muted>{(p.products || []).length} products</Body>
              </View>
            </Row>
            <Row>
              <View style={{ flex: 1 }}><ActionButton title="Edit & send" kind="ghost" onPress={() => setEdit({ page: p.page_no, products: JSON.parse(JSON.stringify(p.products || [])) })} /></View>
              <View style={{ flex: 1 }}><ActionButton title="Skip" kind="ghost" onPress={() => decide.mutate({ decision: 'skip', pages: [p.page_no] })} /></View>
              <View style={{ flex: 1 }}><ActionButton title="Undo" kind="ghost" onPress={() => decide.mutate({ decision: 'waiting', pages: [p.page_no] })} /></View>
            </Row>
          </Card>
        )}
      />
      <Sheet visible={!!edit} onClose={() => setEdit(null)} title={`Page ${edit?.page ?? ''} products`}>
        {edit?.products.map((p, i) => (
          <Card key={i} style={{ marginBottom: 10 }}>
            <Input label="Name" value={p.title || ''} onChangeText={(t) => setProd(i, { title: t })} />
            <Input label="Price" value={p.price == null ? '' : String(p.price)} onChangeText={(t) => setProd(i, { price: t })} keyboardType="numeric" />
            <Input label="Description" value={p.description || ''} onChangeText={(t) => setProd(i, { description: t })} multiline />
            <ActionButton title={p.status === 'removed' ? 'Removed (tap to keep)' : 'Remove'} kind="ghost" allowReadOnly onPress={() => setProd(i, { status: p.status === 'removed' ? 'draft' : 'removed' })} />
          </Card>
        ))}
        <ActionButton title="Save & send to Awaiting Approval" loading={save.isPending} onPress={() => save.mutate()} />
      </Sheet>
    </View>
  );
}
