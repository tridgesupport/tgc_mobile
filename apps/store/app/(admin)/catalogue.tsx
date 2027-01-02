import React, { useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useDebounced } from '@tgc/core';
import { ActionButton, Badge, Body, Card, EmptyState, ErrorRetry, PagedList, ProductImage, Row, SearchBar, Segmented, Skeleton, formatINR, fonts } from '@tgc/ui';

type Tab = 'raw' | 'approved' | 'pdf';

function Raw({ q }: { q: string }) {
  const qc = useQueryClient();
  const promote = useMutation({
    mutationFn: (id: string) => storeApi.toPending(id),
    onSuccess: () => { Alert.alert('Added to pending'); qc.invalidateQueries({ queryKey: ['pending'] }); },
    onError: (e: Error) => Alert.alert('Could not add', e.message),
  });
  return (
    <PagedList<any>
      queryKey={['raw-catalogue', q]} fetchPage={(o) => storeApi.rawCatalogue(o, { q })} getItems={(p) => p.items ?? []}
      keyExtractor={(r) => String(r.id)} empty="No raw catalogue rows."
      renderItem={(r) => (
        <Card>
          <Row>
            <ProductImage uri={r.image_url || r.assets?.[0]?.url || r.imagekit_url} size={56} />
            <View style={{ flex: 1 }}>
              <Body style={{ fontFamily: fonts.sansMedium }} numberOfLines={2}>{r.title || r.product_name}</Body>
              <Body muted numberOfLines={1}>{r.vendor_id} · {r.source}{r.price != null ? ` · ${formatINR(r.price)}` : ''}</Body>
            </View>
          </Row>
          <ActionButton title="Add to pending" kind="ghost" loading={promote.isPending && promote.variables === String(r.id)} onPress={() => promote.mutate(String(r.id))} />
        </Card>
      )}
    />
  );
}

function Approved({ q }: { q: string }) {
  const router = useRouter();
  const [homepage, setHomepage] = useState(false);
  const [removed, setRemoved] = useState(false);
  const header = (
    <Row style={{ gap: 8, paddingVertical: 8 }}>
      <Pressable onPress={() => setHomepage(!homepage)}><Badge text={homepage ? 'Homepage only, on' : 'Homepage only'} tone={homepage ? 'ok' : 'neutral'} /></Pressable>
      <Pressable onPress={() => setRemoved(!removed)}><Badge text={removed ? 'Incl. vendor-removed, on' : 'Incl. vendor-removed'} tone={removed ? 'warn' : 'neutral'} /></Pressable>
    </Row>
  );
  return (
    <PagedList<any>
      queryKey={['approved-catalogue', homepage, removed]} pageSize={50} header={header}
      fetchPage={(o) => storeApi.approvedCatalogue(o, { homepage, removed })}
      getItems={(p) => p.products ?? []}
      filter={(x) => !q || `${x.title} ${x.vendor_brand_name}`.toLowerCase().includes(q.toLowerCase())}
      keyExtractor={(r) => r.id} empty="No approved products."
      renderItem={(r) => (
        <Card onPress={() => router.push({ pathname: '/catalogue-edit/[id]', params: { id: r.id, data: JSON.stringify(r) } })}>
          <Row>
            <ProductImage uri={r.imagekit_optimized_url || r.imagekit_url || r.assets?.[0]?.url} size={56} />
            <View style={{ flex: 1 }}>
              <Body style={{ fontFamily: fonts.sansMedium }} numberOfLines={2}>{r.title}</Body>
              <Body muted numberOfLines={1}>{r.vendor_brand_name} · {r.level_1} › {r.level_2} · {formatINR(r.price ?? r.vendor_price)}</Body>
              <Row style={{ gap: 4 }}>
                {r.is_homepage ? <Badge text="Homepage" tone="ok" /> : null}
                {r.show_product === false ? <Badge text="Hidden" tone="warn" /> : null}
                {r.sold_out ? <Badge text="Sold out" /> : null}
                {r.vendor_deleted ? <Badge text="Vendor removed" tone="danger" /> : null}
              </Row>
            </View>
          </Row>
        </Card>
      )}
    />
  );
}

function Pdf() {
  const router = useRouter();
  const [st, setSt] = useState('');
  const l = useQuery({ queryKey: ['pdf-imports', st], queryFn: () => storeApi.pdfImports(st || undefined), staleTime: 30_000 });
  const b = useQuery({ queryKey: ['pdf-backlog'], queryFn: storeApi.pdfBacklog, staleTime: 60_000 });
  if (l.isLoading) return <Skeleton />;
  if (l.isError && !l.data) return <ErrorRetry message={(l.error as Error).message} onRetry={() => l.refetch()} />;
  const header = (
    <View>
      <Segmented value={st || 'all'} onChange={(v) => setSt(v === 'all' ? '' : v)}
        options={['all', 'needs_review', 'processing', 'done', 'failed'].map((s) => ({ value: s, label: s.replace('needs_', '') }))} />
      {(b.data?.items ?? []).length > 0 && (
        <Card style={{ marginHorizontal: 16, marginBottom: 8 }}>
          <Body style={{ fontFamily: fonts.sansMedium }}>Reader backlog</Body>
          {b.data!.items.map((r: any, i: number) => <Body key={i} muted>{r.label}: {r.n ?? r.pages ?? r.count}</Body>)}
        </Card>
      )}
    </View>
  );
  return (
    <FlatList
      data={l.data?.items ?? []} keyExtractor={(r) => String(r.id)} ListHeaderComponent={header}
      refreshing={l.isRefetching} onRefresh={() => { void l.refetch(); }} contentContainerStyle={{ paddingBottom: 24 }}
      ListEmptyComponent={<EmptyState text="No PDF imports." />}
      renderItem={({ item }) => (
        <Card style={{ marginHorizontal: 16, marginBottom: 10 }} onPress={() => router.push({ pathname: '/pdf/[id]', params: { id: String(item.id) } })}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontFamily: fonts.sansMedium, flex: 1 }} numberOfLines={1}>{item.filename || item.file_name || `Import ${item.id}`}</Body>
            <Badge text={item.status.replace('_', ' ')} tone={item.status === 'needs_review' ? 'warn' : 'neutral'} />
          </Row>
          <Body muted>{item.brand_name || item.vendor_id} · {item.pages_done ?? '?'}/{item.pages_total ?? item.page_count ?? '?'} pages</Body>
        </Card>
      )}
    />
  );
}

export default function Catalogue() {
  const [tab, setTab] = useState<Tab>('approved');
  const [search, setSearch] = useState('');
  const dq = useDebounced(search);
  return (
    <View style={{ flex: 1 }}>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'approved', label: 'Approved' }, { value: 'raw', label: 'Raw' }, { value: 'pdf', label: 'PDF imports' }]} />
      {tab !== 'pdf' && <SearchBar value={search} onChangeText={setSearch} placeholder="Search" />}
      <View style={{ flex: 1, marginTop: 8 }}>
        {tab === 'raw' ? <Raw q={dq} /> : tab === 'approved' ? <Approved q={dq} /> : <Pdf />}
      </View>
    </View>
  );
}
