import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { ApiError, showToast, storeApi, useAuth, type PdfImport } from '@tgc/core';
import { ActionButton, Badge, Body, Button, Card, ErrorRetry, Input, Section, Skeleton, fonts, Toggle } from '@tgc/ui';

const LABEL: Record<string, string> = {
  reporting_app: 'Shopify reporting app (Google Sheet)',
  shopify_website: 'Sync from my Shopify website',
  website_offline: 'TGC builds a CSV from my website',
  csv: 'I upload CSVs',
};

const pdfBusy = (s: string) => s === 'queued' || s === 'processing';
const pdfCounts = (p: PdfImport) =>
  [p.page_count ? `${p.page_count} pages` : null,
    p.products_ready ? `${p.products_ready} products ready to review` : null,
    p.products_sent ? `${p.products_sent} sent` : null, 'Tap to open']
    .filter(Boolean).join(' · ');

export default function CatalogueSource() {
  const { user } = useAuth();
  const vid = user!.vendor_id!;
  const qc = useQueryClient();
  const router = useRouter();
  const q = useQuery({ queryKey: ['catalogue-source', vid], queryFn: () => storeApi.catalogueSource(vid) });
  const pdfs = useQuery({
    queryKey: ['pdf-imports', vid], queryFn: () => storeApi.vendorPdfImports(vid),
    refetchInterval: (query) => (query.state.data?.items.some((p) => pdfBusy(p.status)) ? 4000 : 15000),
  });
  const retry = useMutation({
    mutationFn: (id: number) => storeApi.retryPdfImport(vid, id),
    onSuccess: () => { showToast('Trying again'); qc.invalidateQueries({ queryKey: ['pdf-imports', vid] }); },
    onError: (e: Error) => Alert.alert('Could not retry', e.message),
  });
  const [src, setSrc] = useState('');
  const [sheet, setSheet] = useState('');
  const [consent, setConsent] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [linkMsg, setLinkMsg] = useState('');

  useEffect(() => {
    if (q.data) { setSrc(q.data.catalogue_source || ''); setSheet(q.data.sheet_url || ''); setConsent(!!q.data.website_consent_at); }
  }, [q.data]);

  const hasSites = (q.data?.websites || []).length > 0;
  const hasShopify = (q.data?.shopify_sites || []).length > 0;
  const options = hasShopify ? ['reporting_app', 'shopify_website', 'csv'] : hasSites ? ['website_offline', 'csv'] : ['csv'];
  const needsConsent = src === 'shopify_website' || src === 'website_offline';

  const save = useMutation({
    mutationFn: () => storeApi.setCatalogueSource(vid, { source: src, sheet_url: src === 'reporting_app' ? sheet.trim() : undefined, consent: needsConsent ? consent : undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['catalogue-source', vid] }); showToast('Saved'); },
    onError: (e: Error) => Alert.alert('Could not save', e.message),
  });
  const sync = useMutation({
    mutationFn: () => storeApi.fetchCatalogue(vid),
    onSuccess: (r: any) => showToast(r?.message || 'Sync started'),
    onError: (e: Error) => Alert.alert('Could not sync', e.message),
  });

  const checkLink = async () => {
    setLinkMsg('Checking…');
    try { const j = await storeApi.checkSheetLink(sheet.trim()); setLinkMsg(`We can read "${j.name}".`); }
    catch (e: any) { setLinkMsg(e?.message || "We couldn't open that link."); }
  };

  const pickCsv = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['text/csv', 'text/comma-separated-values', 'text/plain', '*/*'], copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.[0]) return;
    try {
      const text = await (await fetch(r.assets[0].uri)).text();
      const res = await storeApi.importCsv(vid, text);
      setReport(res);
      qc.invalidateQueries({ queryKey: ['catalogue'] });
    } catch (e: any) { Alert.alert('CSV import failed', e?.message || 'Try again.'); }
  };

  const pickPdf = async (force = false, picked?: DocumentPicker.DocumentPickerAsset) => {
    let a = picked;
    if (!a) {
      const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
      if (r.canceled || !r.assets?.[0]) return;
      a = r.assets[0];
    }
    try {
      await storeApi.uploadPdf(vid, { uri: a.uri, name: a.name, type: 'application/pdf' }, force);
      showToast('PDF uploaded. We are reading it now.');
      qc.invalidateQueries({ queryKey: ['pdf-imports', vid] });
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 409) {
        const asset = a;
        Alert.alert('Already uploaded', 'This PDF was uploaded before. Upload it again?', [
          { text: 'Cancel', style: 'cancel' }, { text: 'Upload again', onPress: () => pickPdf(true, asset) },
        ]);
      } else Alert.alert('Upload failed', e?.message || 'Try again.');
    }
  };

  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const d = q.data;

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Your catalogue' }} />
      <Section title="How your catalogue reaches us">
        {options.map((o) => (
          <Card key={o} onPress={() => setSrc(o)} style={{ marginBottom: 8, borderWidth: 1, borderColor: src === o ? '#333' : 'transparent' }}>
            <Body style={{ fontWeight: src === o ? '700' : '500' }}>{LABEL[o]}</Body>
          </Card>
        ))}
        {src === 'reporting_app' && (<>
          <Input label="Google Sheet link" value={sheet} onChangeText={setSheet} autoCapitalize="none" />
          {d?.service_account_email ? <Body muted style={{ fontSize: 12, marginBottom: 6 }}>Share the sheet with {d.service_account_email}</Body> : null}
          <Button title="Check link" kind="ghost" onPress={checkLink} />
          {linkMsg ? <Body muted style={{ marginVertical: 6 }}>{linkMsg}</Body> : null}
        </>)}
        {needsConsent && (
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginVertical: 8 }}>
            <Toggle value={consent} onValueChange={setConsent} />
            <Body muted style={{ flex: 1, fontSize: 12 }}>{d?.consent_text}</Body>
          </View>
        )}
        <ActionButton title="Save method" onPress={() => save.mutate()} loading={save.isPending} disabled={!src || (needsConsent && !consent)} />
        {d?.sheet_last_ingested_at ? <Body muted style={{ marginTop: 8 }}>Last read: {new Date(d.sheet_last_ingested_at).toLocaleString()}</Body> : null}
        <View style={{ height: 8 }} />
        <ActionButton title="Sync now" kind="ghost" onPress={() => sync.mutate()} loading={sync.isPending} />
      </Section>

      <Section title="Upload a CSV">
        <ActionButton title="Choose CSV file" kind="ghost" onPress={pickCsv} />
        {report && (
          <Card style={{ marginTop: 8 }}>
            <Body style={{ fontFamily: fonts.sansMedium }}>{report.message || `${report.imported ?? report.created ?? 0} products imported`}</Body>
            {(report.errors || []).slice(0, 20).map((e: any, i: number) => (
              <Body key={i} muted style={{ fontSize: 12 }}>{typeof e === 'string' ? e : `Row ${e.row}: ${e.error || e.message}`}</Body>
            ))}
          </Card>
        )}
      </Section>

      <Section title="PDF catalogues">
        <ActionButton title="Upload a PDF" kind="ghost" onPress={() => pickPdf()} />
        {(pdfs.data?.items || []).map((p) => (
          <Card key={p.id} style={{ marginTop: 8, gap: 4 }} onPress={() => router.push({ pathname: '/my-pdf/[id]', params: { id: String(p.id) } })}>
            <Body style={{ fontFamily: fonts.sansMedium }}>{p.filename}</Body>
            <Badge text={String(p.status || 'queued').replace('_', ' ')} tone={p.status === 'failed' ? 'danger' : p.status === 'done' ? 'ok' : 'warn'} />
            {p.status_text ? <Body muted style={{ fontSize: 13 }}>{p.status_text}</Body> : null}
            <Body muted style={{ fontSize: 12 }}>{pdfCounts(p)}</Body>
            {p.status === 'queued' || p.status === 'failed' ? (
              <ActionButton title="Retry" kind="ghost" loading={retry.isPending && retry.variables === p.id} onPress={() => retry.mutate(p.id)} />
            ) : null}
          </Card>
        ))}
      </Section>

      <Section title="Videos">
        <Button title="Turn a video into products" kind="ghost" onPress={() => router.push('/video-to-products')} />
      </Section>
    </ScrollView>
  );
}
