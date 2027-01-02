import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as DocumentPicker from 'expo-document-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { showToast, storeApi, useAuth, type CropRect, type NewVideoProduct, type VideoJob, type VideoOptions } from '@tgc/core';
import {
  ActionButton, Badge, Body, Button, Card, CropModal, CroppedThumb, ErrorRetry, ImagePickGrid, Input, Row, ReportLink, Section, Skeleton, colors, fonts } from '@tgc/ui';

const MAX_BYTES = 100 * 1024 * 1024;
const MAX_PRODUCTS = 24;
// Same limits as the server: it reads up to 120 s from anywhere in the first 10 minutes.
const MAX_PART = 120;
const MAX_SOURCE = 600;
const plural = (n: number) => `${n} product${n === 1 ? '' : 's'}`;
const working = (s?: string) => s === 'queued' || s === 'processing';
const tone = (s: string) => (s === 'ready' ? 'ok' : s === 'failed' ? 'danger' : 'warn');

function readRange(from: string, to: string): VideoOptions {
  const start = from.trim() ? Number(from) : 0;
  if (!(start >= 0 && start < MAX_SOURCE)) throw new Error(`"From" must be a number of seconds below ${MAX_SOURCE}.`);
  if (!to.trim()) return { start_sec: start };
  const end = Number(to);
  if (!(end - start >= 1 && end - start <= MAX_PART && end <= MAX_SOURCE)) {
    throw new Error(`"To" must be 1 to ${MAX_PART} seconds after "From", and no later than ${MAX_SOURCE}.`);
  }
  return { start_sec: start, end_sec: end };
}

export default function VideoToProducts() {
  const params = useLocalSearchParams<{ job?: string }>();
  const { user } = useAuth();
  const vid = user!.vendor_id!;
  const qc = useQueryClient();
  const [jobId, setJobId] = useState(params.job ?? '');
  const [link, setLink] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const jobs = useQuery({
    queryKey: ['video-jobs', vid], queryFn: () => storeApi.videoJobs(vid),
    refetchInterval: (query) => (query.state.data?.items.some((j) => working(j.status)) ? 4000 : false),
  });
  const started = (r: { job_id: string } | null) => {
    if (!r) return;
    setJobId(r.job_id);
    qc.invalidateQueries({ queryKey: ['video-jobs', vid] });
  };
  const upload = useMutation({
    mutationFn: async () => {
      const range = readRange(from, to);
      const r = await DocumentPicker.getDocumentAsync({ type: ['video/mp4', 'video/quicktime', 'video/webm'], copyToCacheDirectory: true });
      const a = r.canceled ? null : r.assets?.[0];
      if (!a) return null;
      if (a.size && a.size > MAX_BYTES) throw new Error('The video must be 100 MB or smaller.');
      return storeApi.startVideoUpload(vid, { uri: a.uri, name: a.name, type: a.mimeType || 'video/mp4' }, range);
    },
    onSuccess: started,
    onError: (e: Error) => Alert.alert('Could not upload', e.message),
  });
  const fromLink = useMutation({
    mutationFn: async () => {
      const url = link.trim();
      if (!/^https:\/\/\S+$/i.test(url)) throw new Error('Paste a video link that starts with https://');
      return storeApi.startVideoFromLink(vid, url, readRange(from, to));
    },
    onSuccess: (r) => { setLink(''); started(r); },
    onError: (e: Error) => Alert.alert('Could not use this link', e.message),
  });
  const busy = upload.isPending || fromLink.isPending;
  const paste = async () => {
    const text = (await Clipboard.getStringAsync()).trim();
    if (text) setLink(text); else showToast('Nothing to paste. Copy a video link first.');
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Video to products' }} />
      <Section title="New video">
        <Body muted style={{ marginBottom: 8 }}>Which part of the video shows your products? Leave both boxes empty to use the first 2 minutes.</Body>
        <Row style={{ gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Input testID="video.from" label="From (seconds)" placeholder="0" value={from} onChangeText={setFrom} keyboardType="decimal-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Input testID="video.to" label="To (seconds)" placeholder="End" value={to} onChangeText={setTo} keyboardType="decimal-pad" />
          </View>
        </Row>
        <ActionButton testID="video.upload" title="Choose a video" onPress={() => upload.mutate()} loading={upload.isPending} disabled={busy} />
        <Body muted style={{ marginTop: 6, marginBottom: 16 }}>
          {upload.isPending ? 'Keep this screen open while the video uploads.' : 'MP4, MOV or WEBM, up to 100 MB and 10 minutes.'}
        </Body>
        <Input
          testID="video.link" label="Or paste a link (ad video or reel)" placeholder="https://" value={link} onChangeText={setLink}
          autoCapitalize="none" autoCorrect={false} keyboardType="url"
        />
        <Button testID="video.paste" title="Paste" kind="ghost" onPress={paste} disabled={busy} style={{ marginBottom: 8 }} />
        <ActionButton testID="video.fromLink" title="Use this link" onPress={() => fromLink.mutate()} loading={fromLink.isPending} disabled={busy || !link.trim()} />
      </Section>

      {jobId ? <Job key={jobId} vid={vid} jobId={jobId} /> : null}

      <Section title="Your videos">
        {jobs.isLoading ? <Skeleton count={2} height={40} /> : jobs.isError && !jobs.data ? (
          <ErrorRetry message={(jobs.error as Error).message} onRetry={() => jobs.refetch()} />
        ) : !jobs.data?.items.length ? <Body muted>No videos yet.</Body> : jobs.data.items.slice(0, 10).map((j: VideoJob) => (
          <Card key={j.job_id} onPress={() => setJobId(j.job_id)} style={{ marginBottom: 8, borderColor: j.job_id === jobId ? '#1C1814' : '#E8E0D5' }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Body>{j.created_at ? new Date(j.created_at).toLocaleString() : 'Video'}</Body>
              <Badge text={j.status} tone={tone(j.status)} />
            </Row>
          </Card>
        ))}
      </Section>
    </ScrollView>
  );
}

interface Draft { key: number; title: string; description: string; price: string; moq: string; frames: string[]; crops: Record<string, CropRect>; selected?: boolean }
let nextKey = 1;
const blank = (d: Partial<Draft> = {}): Draft => ({ key: nextKey++, title: '', description: '', price: '', moq: '1', frames: [], crops: {}, selected: false, ...d });

function Job({ vid, jobId }: { vid: string; jobId: string }) {
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [cropping, setCropping] = useState<{ key: number; frame: string; url: string } | null>(null);
  const q = useQuery({
    queryKey: ['video-job', vid, jobId], queryFn: () => storeApi.videoJob(vid, jobId),
    refetchInterval: (query) => (query.state.data && !working(query.state.data.status) ? false : 4000),
  });
  const create = useMutation({
    mutationFn: (req: { keys: number[]; products: NewVideoProduct[] }) =>
      storeApi.videoCreateProducts(vid, jobId, req.products).then((r) => ({ r, keys: req.keys })),
    onSuccess: ({ r, keys }) => {
      const sent = new Set(keys);
      setDrafts((all) => all.filter((d) => !sent.has(d.key)));
      qc.invalidateQueries({ queryKey: ['catalogue'] });
      Alert.alert(`${plural(r.created_count)} sent for approval`);
    },
    onError: (e: Error) => Alert.alert('Could not create products', e.message),
  });
  if (q.isLoading) return <Skeleton count={2} />;
  if (!q.data) return <ErrorRetry message={(q.error as Error | null)?.message} onRetry={() => q.refetch()} />;
  const j = q.data;
  const frames = j.frames ?? [];
  const suggestions = j.ai_suggestions ?? [];
  const patch = (key: number, p: Partial<Draft>) => setDrafts((all) => all.map((d) => (d.key === key ? { ...d, ...p } : d)));

  const applySuggestions = () => {
    const used = new Set<string>();
    setDrafts(suggestions.slice(0, MAX_PRODUCTS).map((s) => {
      const ids = s.frame_ids.filter((f) => !used.has(f));
      ids.forEach((f) => used.add(f));
      return blank({
        title: s.title || '', description: s.description || '', frames: ids,
        price: s.price_guess != null ? String(s.price_guess) : '',
      });
    }).filter((d) => d.frames.length));
  };

  const setCrop = (rect: CropRect | null) => {
    if (!cropping) return;
    setDrafts((all) => all.map((d) => {
      if (d.key !== cropping.key) return d;
      const crops = { ...d.crops };
      if (rect) crops[cropping.frame] = rect; else delete crops[cropping.frame];
      return { ...d, crops };
    }));
    setCropping(null);
  };

  const submitDrafts = (target: Draft[]) => {
    if (!target.length) return;
    const out: NewVideoProduct[] = [];
    for (const d of target) {
      const idx = drafts.findIndex((x) => x.key === d.key);
      const n = `Product ${idx + 1}`;
      if (!d.title.trim()) return Alert.alert(`${n} needs a name.`);
      if (!d.frames.length) return Alert.alert(`${n} needs at least one picture.`);
      const price = d.price.trim() ? Number(d.price) : undefined;
      if (price !== undefined && !(price > 0)) return Alert.alert(`${n}: enter a price above 0.`);
      const moq = d.moq.trim() ? Number(d.moq) : 1;
      if (!(Number.isInteger(moq) && moq >= 1)) return Alert.alert(`${n}: minimum order quantity must be at least 1.`);
      const crops = Object.fromEntries(Object.entries(d.crops).filter(([id]) => d.frames.includes(id)));
      out.push({ title: d.title.trim(), description: d.description.trim() || undefined, price, min_order_qty: moq, frame_ids: d.frames, crops });
    }
    create.mutate({ keys: target.map((d) => d.key), products: out });
  };

  const pickedDrafts = drafts.filter((d) => d.selected);
  const allSelected = drafts.length > 0 && pickedDrafts.length === drafts.length;

  return (
    <Section title="Selected video">
      <Badge text={j.status} tone={tone(j.status)} />
      {working(j.status) ? <Body muted style={{ marginTop: 8 }}>Picking the best pictures. This updates by itself.</Body> : null}
      {j.status === 'failed' ? <Body style={{ marginTop: 8 }}>{j.error || 'We could not read this video. Try another one.'}</Body> : null}
      {j.status === 'ready' ? (
        <View style={{ marginTop: 12, gap: 12 }}>
          {j.error ? <Body muted>{j.error}</Body> : null}
          {suggestions.length ? (
            <ReportLink label="Report these AI suggestions" onReport={(reason, note) => storeApi.report(vid, { targetType: 'ai_text', targetId: jobId, reason, note })} />
          ) : null}
          {suggestions.length ? <Button title={`Start from ${suggestions.length} AI suggestions`} kind="ghost" onPress={applySuggestions} /> : null}
          {drafts.length > 1 ? (
            <Pressable
              onPress={() => setDrafts((all) => all.map((d) => ({ ...d, selected: !allSelected })))}
              hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: allSelected }}
            >
              <Row style={{ gap: 8 }}>
                <View style={{
                  width: 22, height: 22, borderRadius: 5, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
                  borderColor: allSelected ? colors.ink : colors.muted, backgroundColor: allSelected ? colors.ink : 'transparent',
                }}>
                  {allSelected ? <Text style={{ color: '#fff', fontSize: 13 }}>✓</Text> : null}
                </View>
                <Body>Select all ({drafts.length})</Body>
              </Row>
            </Pressable>
          ) : null}
          {drafts.map((d, i) => {
            // A frame can belong to one product only, so hide frames other drafts have taken.
            const taken = new Set(drafts.filter((o) => o.key !== d.key).flatMap((o) => o.frames));
            const free = frames.filter((f) => !taken.has(f.frame_id));
            const allFreePicked = free.length > 0 && free.every((f) => d.frames.includes(f.frame_id));
            return (
              <Card key={d.key}>
                <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                  <Pressable
                    onPress={() => patch(d.key, { selected: !d.selected })}
                    hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: !!d.selected }}
                  >
                    <Row style={{ gap: 8 }}>
                      <View style={{
                        width: 22, height: 22, borderRadius: 5, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
                        borderColor: d.selected ? colors.ink : colors.muted, backgroundColor: d.selected ? colors.ink : 'transparent',
                      }}>
                        {d.selected ? <Text style={{ color: '#fff', fontSize: 13 }}>✓</Text> : null}
                      </View>
                      <Body style={{ fontFamily: fonts.sansMedium }}>Product {i + 1}</Body>
                    </Row>
                  </Pressable>
                  <Button
                    title={allFreePicked ? 'Clear pictures' : 'Select all pictures'}
                    kind="ghost"
                    onPress={() => patch(d.key, {
                      frames: allFreePicked ? [] : free.map((f) => f.frame_id),
                      crops: allFreePicked ? {} : d.crops,
                    })}
                  />
                </Row>
                <Input label="Name" value={d.title} onChangeText={(t) => patch(d.key, { title: t })} />
                <Input label="Description" value={d.description} onChangeText={(t) => patch(d.key, { description: t })} multiline />
                <Input label="Price (₹)" value={d.price} onChangeText={(t) => patch(d.key, { price: t })} keyboardType="decimal-pad" />
                <Input label="Minimum order quantity" value={d.moq} onChangeText={(t) => patch(d.key, { moq: t })} keyboardType="number-pad" />
                <ImagePickGrid
                  urls={free.map((f) => f.image_url)}
                  selected={d.frames.map((id) => frames.find((f) => f.frame_id === id)?.image_url ?? '').filter(Boolean)}
                  onChange={(urls) => {
                    const ids = urls.flatMap((u) => frames.filter((f) => f.image_url === u).slice(0, 1).map((f) => f.frame_id));
                    // A picture that is unticked loses its crop.
                    patch(d.key, { frames: ids, crops: Object.fromEntries(Object.entries(d.crops).filter(([id]) => ids.includes(id))) });
                  }}
                />
                {d.frames.length ? (
                  <View style={{ marginTop: 12 }}>
                    <Body muted style={{ marginBottom: 8 }}>Pictures in this product. Tap Crop to cut a picture down to just the product.</Body>
                    <Row style={{ flexWrap: 'wrap', gap: 8, alignItems: 'flex-start' }}>
                      {d.frames.map((id) => {
                        const url = frames.find((f) => f.frame_id === id)?.image_url;
                        return url ? (
                          <View key={id} style={{ width: 100, alignItems: 'center' }}>
                            <CroppedThumb uri={url} rect={d.crops[id]} />
                            <Button
                              testID={`video.crop.${id}`} title={d.crops[id] ? '✓ Cropped' : 'Crop'} kind="ghost"
                              onPress={() => setCropping({ key: d.key, frame: id, url })}
                              style={{ marginTop: 4, alignSelf: 'stretch', paddingHorizontal: 4 }}
                            />
                          </View>
                        ) : null;
                      })}
                    </Row>
                  </View>
                ) : null}
                <Row style={{ gap: 8, marginTop: 10 }}>
                  <View style={{ flex: 1 }}>
                    <ActionButton
                      title="Send for approval"
                      loading={create.isPending && create.variables?.keys.length === 1 && create.variables.keys[0] === d.key}
                      onPress={() => submitDrafts([d])}
                    />
                  </View>
                  <Button title="Remove" kind="ghost" onPress={() => setDrafts((all) => all.filter((o) => o.key !== d.key))} />
                </Row>
              </Card>
            );
          })}
          <Button title="Add a product" kind="ghost" disabled={drafts.length >= MAX_PRODUCTS} onPress={() => setDrafts((all) => [...all, blank()])} />
          {cropping ? (
            <CropModal
              uri={cropping.url} initial={drafts.find((d) => d.key === cropping.key)?.crops[cropping.frame]}
              onDone={setCrop} onCancel={() => setCropping(null)}
            />
          ) : null}
          {drafts.length ? (
            <ActionButton
              testID="video.create"
              title={pickedDrafts.length ? `Send selected (${pickedDrafts.length}) for approval` : `Send all (${drafts.length}) for approval`}
              onPress={() => submitDrafts(pickedDrafts.length ? pickedDrafts : drafts)}
              loading={create.isPending}
            />
          ) : null}
        </View>
      ) : null}
    </Section>
  );
}
