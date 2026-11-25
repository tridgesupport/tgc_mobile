import React, { useState } from 'react';
import { Alert, FlatList, ScrollView, View } from 'react-native';
import { Stack } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { ActionButton, Badge, Body, Card, EmptyState, ErrorRetry, Row, Segmented, Skeleton, Title } from '@tgc/ui';

type Tab = 'overview' | 'activity' | 'ideas' | 'lessons';

function Overview() {
  const [days, setDays] = useState('7');
  const q = useQuery({ queryKey: ['ai-overview', days], queryFn: () => storeApi.aiOverview(Number(days)), staleTime: 60_000 });
  const pr = useQuery({ queryKey: ['ai-priority'], queryFn: storeApi.aiPriority, staleTime: 60_000 });
  const v = useQuery({ queryKey: ['vendor-names'], queryFn: () => storeApi.vendors(0), staleTime: 300_000 });
  const qc = useQueryClient();
  const setP = useMutation({
    mutationFn: (id: string | null) => storeApi.setAiPriority(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai-priority'] }), onError: (e: Error) => Alert.alert('Could not set', e.message),
  });
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
      <Segmented value={days} onChange={setDays} options={['1', '7', '30', '90'].map((d) => ({ value: d, label: `${d} d` }))} />
      <View style={{ padding: 16, paddingTop: 0 }}>
        {q.isLoading && <Skeleton count={2} />}
        {q.isError && !q.data && <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />}
        {q.data && (
          <Card>
            {Object.entries(q.data).filter(([, x]) => ['string', 'number', 'boolean'].includes(typeof x)).map(([k, x]) => (
              <Body key={k}><Body muted>{k.replace(/_/g, ' ')}: </Body>{String(x)}</Body>
            ))}
            {Object.entries(q.data).filter(([, x]) => x && typeof x === 'object' && !Array.isArray(x)).map(([k, x]) => (
              <View key={k} style={{ marginTop: 8 }}>
                <Body style={{ fontWeight: '600' }}>{k.replace(/_/g, ' ')}</Body>
                {Object.entries(x as object).filter(([, y]) => typeof y !== 'object').map(([k2, y]) => <Body key={k2} muted>{k2.replace(/_/g, ' ')}: {String(y)}</Body>)}
              </View>
            ))}
          </Card>
        )}
        <Title style={{ fontSize: 18, marginTop: 16 }}>Process first</Title>
        <Body muted>Current: {pr.data?.vendor_id || 'none'}</Body>
        <Segmented value={pr.data?.vendor_id || 'none'} onChange={(id) => setP.mutate(id === 'none' ? null : id)}
          options={[{ value: 'none', label: 'None' }, ...(v.data?.vendors ?? []).map((x) => ({ value: x.id, label: x.brand_name || x.id }))]} />
      </View>
    </ScrollView>
  );
}

function Activity() {
  const q = useQuery({ queryKey: ['ai-runs'], queryFn: () => storeApi.aiRuns(), staleTime: 30_000 });
  const [open, setOpen] = useState<string | null>(null);
  const run = useQuery({ queryKey: ['ai-run', open], queryFn: () => storeApi.aiRun(open!), enabled: !!open });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const items: any[] = q.data?.runs ?? q.data?.items ?? [];
  return (
    <FlatList
      data={items} keyExtractor={(r) => String(r.id)} contentContainerStyle={{ padding: 16 }}
      refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }}
      ListEmptyComponent={<EmptyState text="No AI activity." />} ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item: r }) => (
        <Card onPress={() => setOpen(open === String(r.id) ? null : String(r.id))}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '600', flex: 1 }} numberOfLines={1}>{r.kind || r.task || r.type || `Run ${r.id}`}</Body>
            <Badge text={r.status || 'run'} tone={r.status === 'error' ? 'danger' : 'neutral'} />
          </Row>
          <Body muted>{String(r.created_at || r.started_at || '').slice(0, 16)}{r.product_title ? ` · ${r.product_title}` : ''}</Body>
          {open === String(r.id) && run.data ? (
            <Body muted style={{ marginTop: 6 }}>{JSON.stringify(run.data, null, 1).slice(0, 1500)}</Body>
          ) : null}
        </Card>
      )}
    />
  );
}

function Ideas() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['hamper-ideas'], queryFn: () => storeApi.hamperIdeas('draft'), staleTime: 30_000 });
  const decide = useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: 'approved' | 'rejected' }) => storeApi.hamperDecision(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hamper-ideas'] }), onError: (e: Error) => Alert.alert('Could not save decision', e.message),
  });
  if (q.isLoading) return <Skeleton />;
  return (
    <FlatList
      data={q.data?.ideas ?? []} keyExtractor={(i: any) => String(i.id)} contentContainerStyle={{ padding: 16 }}
      ListEmptyComponent={<EmptyState text="No draft ideas." />} ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item: i }: { item: any }) => (
        <Card>
          <Body style={{ fontWeight: '600' }}>{i.title || i.name || `Idea ${i.id}`}</Body>
          {i.description || i.rationale ? <Body muted numberOfLines={5}>{i.description || i.rationale}</Body> : null}
          <Row>
            <View style={{ flex: 1 }}><ActionButton title="Approve" onPress={() => decide.mutate({ id: i.id, status: 'approved' })} /></View>
            <View style={{ flex: 1 }}><ActionButton title="Reject" kind="ghost" onPress={() => decide.mutate({ id: i.id, status: 'rejected' })} /></View>
          </Row>
        </Card>
      )}
    />
  );
}

function Lessons() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['ai-lessons'], queryFn: storeApi.lessons, staleTime: 30_000 });
  const done = () => qc.invalidateQueries({ queryKey: ['ai-lessons'] });
  const learn = useMutation({
    mutationFn: () => storeApi.learnLessons(), onSuccess: (r) => { Alert.alert('Learned', `${r?.added ?? 0} new lessons`); done(); }, onError: (e: Error) => Alert.alert('Could not learn', e.message),
  });
  const decide = useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: 'active' | 'rejected' | 'candidate' }) => storeApi.lessonDecision(id, status),
    onSuccess: done, onError: (e: Error) => Alert.alert('Could not save', e.message),
  });
  if (q.isLoading) return <Skeleton />;
  return (
    <FlatList
      data={q.data?.lessons ?? []} keyExtractor={(l: any) => String(l.id)} contentContainerStyle={{ padding: 16 }}
      ListHeaderComponent={<ActionButton title="Learn new lessons" kind="ghost" loading={learn.isPending} onPress={() => learn.mutate()} />}
      ListEmptyComponent={<EmptyState text="No lessons." />} ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item: l }: { item: any }) => (
        <Card>
          <Badge text={l.status} tone={l.status === 'active' ? 'ok' : l.status === 'rejected' ? 'danger' : 'warn'} />
          <Body style={{ marginTop: 4 }}>{l.lesson || l.text || l.rule}</Body>
          <Row>
            <View style={{ flex: 1 }}><ActionButton title="Activate" disabled={l.status === 'active'} onPress={() => decide.mutate({ id: l.id, status: 'active' })} /></View>
            <View style={{ flex: 1 }}><ActionButton title="Reject" kind="ghost" disabled={l.status === 'rejected'} onPress={() => decide.mutate({ id: l.id, status: 'rejected' })} /></View>
          </Row>
        </Card>
      )}
    />
  );
}

export default function AiTools() {
  const [tab, setTab] = useState<Tab>('overview');
  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'AI tools' }} />
      <Segmented value={tab} onChange={setTab} options={[{ value: 'overview', label: 'Overview' }, { value: 'activity', label: 'Activity' }, { value: 'ideas', label: 'Hamper ideas' }, { value: 'lessons', label: 'Lessons' }]} />
      {tab === 'overview' ? <Overview /> : tab === 'activity' ? <Activity /> : tab === 'ideas' ? <Ideas /> : <Lessons />}
    </View>
  );
}
