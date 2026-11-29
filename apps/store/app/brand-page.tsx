import React, { useCallback, useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { FlashList } from '@shopify/flash-list';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { showToast, storeApi, useAuth, type BrandPage, type BrandPagePatch, type IgKind, type IgMedia } from '@tgc/core';
import { ActionButton, Body, Button, ErrorRetry, Input, ProductImage, Row, Section, Segmented, Skeleton, colors } from '@tgc/ui';

type TextKey = 'brand_slug' | 'brand_bio' | 'logo_url' | 'brand_banner_url' | 'instagram_handle';
const URL_KEYS: TextKey[] = ['logo_url', 'brand_banner_url'];

export default function BrandPageScreen() {
  const { user } = useAuth();
  const vid = user!.vendor_id!;
  const qc = useQueryClient();
  const router = useRouter();
  const q = useQuery({ queryKey: ['brand-page', vid], queryFn: () => storeApi.brandPage(vid) });
  // Only the fields the vendor has typed in; everything else follows the server.
  const [edits, setEdits] = useState<BrandPagePatch>({});
  const [kind, setKind] = useState<IgKind>('all');
  const [selected, setSelected] = useState<number[]>([]);
  const [aiExtract, setAiExtract] = useState(true);
  const media = useQuery({
    queryKey: ['ig-media', vid, kind], queryFn: () => storeApi.instagramMedia(vid, kind), enabled: !!q.data,
  });

  // Instagram sign-in finishes on the web portal, so re-read when the vendor comes back.
  const refetch = q.refetch;
  useFocusEffect(useCallback(() => { void refetch(); }, [refetch]));

  const save = useMutation({
    mutationFn: (patch: BrandPagePatch) => storeApi.patchBrandPage(vid, patch),
    onSuccess: async () => { await refetch(); setEdits({}); showToast('Brand page saved'); },
    onError: (e: Error) => Alert.alert('Could not save', e.message),
  });
  const sync = useMutation({
    mutationFn: () => storeApi.instagramSync(vid, { include_posts: true, include_reels: true, include_stories: true, limit: 10 }),
    onSuccess: (r) => {
      showToast(`Synced ${r.synced_posts} posts, ${r.synced_reels} reels, ${r.synced_stories} stories`);
      qc.invalidateQueries({ queryKey: ['ig-media', vid] });
      void refetch();
    },
    onError: (e: Error) => Alert.alert('Instagram sync failed', e.message),
  });
  const toProducts = useMutation({
    mutationFn: () => storeApi.instagramToProducts(vid, { media_ids: selected, ai_extract: aiExtract }),
    onSuccess: (r) => {
      setSelected((r.errors ?? []).map((e) => e.media_id));
      qc.invalidateQueries({ queryKey: ['ig-media', vid] });
      qc.invalidateQueries({ queryKey: ['catalogue'] });
      const notes = [...(r.errors ?? []).slice(0, 5).map((e) => `• ${e.error}`), r.ai_note].filter(Boolean).join('\n');
      Alert.alert(`${r.created_count} products sent for approval`, notes || undefined);
    },
    onError: (e: Error) => Alert.alert('Could not add products', e.message),
  });
  const frames = useMutation({
    mutationFn: (mediaId: number) => storeApi.startVideoFromInstagram(vid, mediaId, { start_sec: 0 }),
    onSuccess: (r) => router.push({ pathname: '/video-to-products', params: { job: r.job_id } }),
    onError: (e: Error) => Alert.alert('Could not start', e.message),
  });
  const connect = useMutation({
    mutationFn: async () => { const { auth_url } = await storeApi.instagramConnectUrl(vid); await WebBrowser.openBrowserAsync(auth_url); },
    onSuccess: () => { void refetch(); },
    onError: (e: Error) => Alert.alert('Could not connect Instagram', e.message),
  });

  const title = <Stack.Screen options={{ title: 'Brand page' }} />;
  if (q.isLoading) return <>{title}<Skeleton /></>;
  if (!q.data) return <>{title}<ErrorRetry message={(q.error as Error | null)?.message} onRetry={() => q.refetch()} /></>;
  const d: BrandPage = q.data;
  const val = (k: TextKey) => edits[k] ?? d[k] ?? '';
  const field = (k: TextKey) => ({ value: val(k), onChangeText: (t: string) => setEdits((e) => ({ ...e, [k]: t })) });
  const showFeed = edits.show_instagram_feed ?? d.show_instagram_feed;

  const submit = () => {
    const patch: BrandPagePatch = {};
    for (const k of ['brand_slug', 'brand_bio', 'logo_url', 'brand_banner_url', 'instagram_handle'] as TextKey[]) {
      const next = edits[k]?.trim();
      if (next === undefined || next === (d[k] ?? '')) continue;
      if (k === 'brand_slug' && !/^[a-z0-9-]{3,60}$/.test(next)) {
        return Alert.alert('Page address must be 3 to 60 characters: small letters, numbers and hyphens.');
      }
      if (URL_KEYS.includes(k) && next && !next.startsWith('https://')) return Alert.alert('Image links must start with https://');
      patch[k] = next;
    }
    if (showFeed !== d.show_instagram_feed) patch.show_instagram_feed = showFeed;
    if (!Object.keys(patch).length) return showToast('Nothing to save');
    save.mutate(patch);
  };

  const header = (
    <View>
      <Section title={d.brand_name || 'Your brand'}>
        <Input testID="brand.slug" label="Page address" autoCapitalize="none" autoCorrect={false} {...field('brand_slug')} />
        <Input testID="brand.bio" label="About your brand (no phone, email or handles)" multiline maxLength={1000} style={{ minHeight: 100, textAlignVertical: 'top' }} {...field('brand_bio')} />
        <Input label="Logo link (https)" autoCapitalize="none" autoCorrect={false} {...field('logo_url')} />
        <Input label="Banner link (https)" autoCapitalize="none" autoCorrect={false} {...field('brand_banner_url')} />
        <Input testID="brand.instagram" label="Instagram handle" autoCapitalize="none" autoCorrect={false} {...field('instagram_handle')} />
        <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
          <Body>Show my Instagram feed</Body>
          <Switch value={showFeed} onValueChange={(v) => setEdits((e) => ({ ...e, show_instagram_feed: v }))} />
        </Row>
        <ActionButton testID="brand.save" title="Save brand page" onPress={submit} loading={save.isPending} />
      </Section>

      <Section title="Instagram">
        <Body muted style={{ marginBottom: 8 }}>
          {d.instagram_connected ? 'Connected.' : 'Not connected.'}
          {d.instagram_last_synced_at ? ` Last synced ${new Date(d.instagram_last_synced_at).toLocaleString()}.` : ''}
        </Body>
        {d.instagram_oauth_available ? (
          <ActionButton title={d.instagram_connected ? 'Reconnect Instagram' : 'Connect Instagram'} kind="ghost" onPress={() => connect.mutate()} loading={connect.isPending} />
        ) : null}
        <View style={{ height: 8 }} />
        <ActionButton testID="brand.sync" title="Sync posts, reels and stories" kind="ghost" onPress={() => sync.mutate()} loading={sync.isPending} />
        {sync.isPending ? <Body muted style={{ marginTop: 6 }}>This can take a few minutes.</Body> : null}
      </Section>

      <View style={{ marginHorizontal: -16 }}>
        <Segmented<IgKind>
          options={[{ value: 'all', label: 'All' }, { value: 'post', label: 'Posts' }, { value: 'reel', label: 'Reels' }, { value: 'story', label: 'Stories' }]}
          value={kind} onChange={(k) => { setKind(k); setSelected([]); }}
        />
      </View>
    </View>
  );

  const items = media.data?.items ?? [];
  return (
    <View style={{ flex: 1 }}>
      {title}
      <FlashList
        data={items} numColumns={3} keyExtractor={(m) => String(m.id)} extraData={[selected, frames.isPending]}
        keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16 }}
        ListHeaderComponent={header}
        ListEmptyComponent={media.isLoading ? <Skeleton count={2} /> : media.isError ? (
          <ErrorRetry message={(media.error as Error).message} onRetry={() => media.refetch()} />
        ) : <Body muted style={{ textAlign: 'center', padding: 24 }}>Nothing synced yet.</Body>}
        renderItem={({ item: m }: { item: IgMedia }) => {
          const on = selected.includes(m.id);
          const done = !!m.imported_product_id;
          return (
            <View style={{ alignItems: 'center', marginBottom: 12, gap: 4 }}>
              <Pressable
                disabled={done}
                onPress={() => {
                  if (!on && selected.length >= 30) return Alert.alert('You can add up to 30 posts at a time.');
                  setSelected(on ? selected.filter((x) => x !== m.id) : [...selected, m.id]);
                }}
                style={{ borderWidth: 2, borderRadius: 8, borderColor: on ? colors.ok : 'transparent', opacity: done ? 0.5 : 1 }}
              >
                <ProductImage uri={m.thumbnail_url} size={96} />
              </Pressable>
              <Body muted style={{ fontSize: 11 }}>{done ? 'Added' : on ? '✓ Selected' : m.media_kind}</Body>
              {m.video_url ? (
                <Pressable disabled={frames.isPending} onPress={() => frames.mutate(m.id)} hitSlop={8}>
                  <Body style={{ fontSize: 12, textDecorationLine: 'underline' }}>
                    {frames.isPending && frames.variables === m.id ? 'Starting…' : 'Extract frames'}
                  </Body>
                </Pressable>
              ) : null}
            </View>
          );
        }}
      />
      {selected.length ? (
        <View style={{ padding: 16, borderTopWidth: 1, borderColor: colors.sand, gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body>Let AI fill in the details</Body>
            <Switch value={aiExtract} onValueChange={setAiExtract} />
          </Row>
          <ActionButton testID="brand.to_products" title={`Add ${selected.length} as products`} onPress={() => toProducts.mutate()} loading={toProducts.isPending} />
          <Button title="Clear selection" kind="ghost" onPress={() => setSelected([])} />
        </View>
      ) : null}
    </View>
  );
}
