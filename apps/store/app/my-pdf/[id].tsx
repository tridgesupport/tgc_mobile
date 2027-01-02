import React, { useState } from 'react';
import { Alert, Pressable, RefreshControl, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { showToast, storeApi, useAuth, type PdfImportProduct, type PdfProductPatch, type PdfSendResult } from '@tgc/core';
import {
  ActionButton, Badge, Body, Button, Card, EmptyState, ErrorRetry, Input, ProductImage, Row, Sheet, Skeleton, colors, formatINR, fonts } from '@tgc/ui';

const MAX_PHOTOS = 4;
const blank = (v: unknown) => v === null || v === undefined || v === '';
/** Mirrors the server: no price for the product, or for a variant with none to fall back on. */
const needsPrice = (p: PdfImportProduct) =>
  blank(p.price) && (!p.variants?.length || p.variants.some((v) => blank(v.price)));

const priceText = (v: unknown) => (blank(v) ? '' : String(v));
/** '' → null (no price); undefined when it isn't a usable amount. */
const parsePrice = (t: string) => {
  const clean = t.replace(/[₹,\s]/g, '');
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

function sendSummary(r: PdfSendResult) {
  return [
    `${r.sent} sent for approval`,
    r.held ? `${r.held} already approved, left unchanged` : null,
    r.needs_price.length ? `${r.needs_price.length} need a price` : null,
  ].filter(Boolean).join(' · ');
}

export default function MyPdfImport() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const vid = user!.vendor_id!;
  const qc = useQueryClient();
  const { bottom } = useSafeAreaInsets();
  const [selected, setSelected] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ['my-pdf-import', vid, id], queryFn: () => storeApi.vendorPdfImport(vid, id),
    refetchInterval: (query) => (['queued', 'processing'].includes(query.state.data?.status ?? '') ? 4000 : false),
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['my-pdf-import', vid, id] });
    qc.invalidateQueries({ queryKey: ['pdf-imports', vid] });
  };
  const retry = useMutation({
    mutationFn: () => storeApi.retryPdfImport(vid, id),
    onSuccess: () => { showToast('Trying again'); refresh(); },
    onError: (e: Error) => Alert.alert('Could not retry', e.message),
  });
  const send = useMutation({
    mutationFn: (keys?: string[]) => storeApi.sendPdfProducts(vid, id, keys),
    onSuccess: (r) => {
      setSelected([]);
      showToast(sendSummary(r));
      if (r.errors.length) Alert.alert('Some products were not sent', r.errors.slice(0, 10).join('\n'));
      qc.invalidateQueries({ queryKey: ['catalogue'] });
    },
    onError: (e: Error) => Alert.alert('Could not send', e.message),
    onSettled: refresh,
  });
  const restore = useMutation({
    mutationFn: (key: string) => storeApi.patchPdfProduct(vid, id, key, { removed: false }),
    onSuccess: refresh,
    onError: (e: Error) => Alert.alert('Could not restore', e.message),
  });
  if (q.isLoading) return <Skeleton />;
  if (!q.data) return <ErrorRetry message={(q.error as Error | null)?.message} onRetry={() => q.refetch()} />;
  const d = q.data;
  const products = d.products ?? [];
  const reading = d.status === 'processing';
  const busy = reading || d.status === 'queued';
  const ready = products.filter((p) => p.status === 'draft').map((p) => p.key);
  const sentCount = products.filter((p) => p.status === 'sent').length;
  const picked = selected.filter((k) => ready.includes(k));
  const allPicked = ready.length > 0 && picked.length === ready.length;
  const open = products.find((p) => p.key === editing && p.status !== 'sent');
  const toggle = (key: string) => setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen options={{ title: d.filename }} />
      <FlashList
        data={products} keyExtractor={(p, i) => `${p.key}-${i}`} extraData={[selected, reading]}
        contentContainerStyle={{ padding: 16 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListEmptyComponent={<EmptyState text={busy ? 'We are reading your PDF.' : 'No products from this PDF yet.'} />}
        ListHeaderComponent={
          <View style={{ gap: 6, marginBottom: 12 }}>
            <Badge text={d.status.replace('_', ' ')} tone={d.status === 'failed' ? 'danger' : d.status === 'done' ? 'ok' : 'warn'} />
            {d.status_text ? <Body>{d.status_text}</Body> : null}
            <Body muted>
              {d.page_count ?? '—'} pages · {d.pages_passed ?? '—'} read · {ready.length} ready to review · {sentCount} sent
            </Body>
            {d.status === 'queued' || d.status === 'failed' ? (
              <ActionButton title="Retry" kind="ghost" loading={retry.isPending} onPress={() => retry.mutate()} />
            ) : null}
            {ready.length ? (
              <>
                <Body muted style={{ fontSize: 13 }}>Check each product, change anything that's wrong, then send it for approval.</Body>
                <Check label="Select all" on={allPicked} onPress={() => setSelected(allPicked ? [] : ready)} />
              </>
            ) : null}
          </View>
        }
        renderItem={({ item: p }) => {
          const draft = p.status === 'draft';
          return (
            <Card style={{ gap: 6 }} onPress={draft && !reading ? () => setEditing(p.key) : undefined}>
              <Row style={{ alignItems: 'flex-start' }}>
                {draft ? <Check label={`Select ${p.title || 'product'}`} hideLabel on={picked.includes(p.key)} onPress={() => toggle(p.key)} /> : null}
                <ProductImage uri={p.images?.[0]} size={64} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Body numberOfLines={2} style={{ fontFamily: fonts.sansMedium }}>{p.title || 'Untitled'}</Body>
                  <Body muted={!needsPrice(p)} style={needsPrice(p) ? { color: colors.danger } : undefined}>
                    {needsPrice(p) ? 'Add a price' : blank(p.price) ? 'Priced by option' : formatINR(p.price)}
                    {p.page != null ? ` · page ${p.page}` : ''}
                  </Body>
                  {p.status === 'sent' ? <Badge text={p.held ? 'Already approved, unchanged' : 'Sent for approval'} tone="ok" /> : null}
                  {p.status === 'removed' ? <Badge text="Removed" /> : null}
                </View>
              </Row>
              {p.description ? <Body muted numberOfLines={3} style={{ fontSize: 13 }}>{p.description}</Body> : null}
              {p.variants?.length ? (
                <Body muted style={{ fontSize: 12 }}>
                  {p.variants.map((v) => `${v.option1_value || v.sku || 'Option'} ${formatINR(v.price ?? p.price)}`).join(' · ')}
                </Body>
              ) : null}
              {draft && p.flags?.length ? (
                <Body style={{ fontSize: 12, color: colors.warn }}>{p.flags.map((f) => f.text).join(' · ')}</Body>
              ) : null}
              {draft ? (
                <Row style={{ gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <ActionButton title="Edit" kind="ghost" disabled={reading} onPress={() => setEditing(p.key)} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <ActionButton
                      title="Send for approval"
                      disabled={reading}
                      loading={send.isPending && send.variables?.length === 1 && send.variables[0] === p.key}
                      onPress={() => send.mutate([p.key])}
                    />
                  </View>
                </Row>
              ) : null}
              {p.status === 'removed' ? (
                <ActionButton title="Restore" kind="ghost" disabled={reading}
                  loading={restore.isPending && restore.variables === p.key} onPress={() => restore.mutate(p.key)} />
              ) : null}
            </Card>
          );
        }}
      />
      {ready.length ? (
        <View style={{ padding: 12, paddingBottom: 12 + bottom, borderTopWidth: 1, borderColor: colors.line, backgroundColor: colors.cream }}>
          <ActionButton
            title={picked.length ? `Send selected (${picked.length})` : `Send all (${ready.length})`}
            disabled={reading} loading={send.isPending}
            onPress={() => send.mutate(picked.length ? picked : undefined)}
          />
        </View>
      ) : null}
      <Sheet visible={!!open && open.status === 'draft'} title="Edit product" onClose={() => setEditing(null)}>
        {open ? <Editor key={open.key} vid={vid} importId={id} product={open} onDone={() => setEditing(null)} onChanged={refresh} /> : null}
      </Sheet>
    </View>
  );
}

function Check({ label, hideLabel, on, onPress }: { label: string; hideLabel?: boolean; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label}>
      <Row style={{ gap: 8 }}>
        <View style={{
          width: 24, height: 24, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
          borderColor: on ? colors.ink : colors.muted, backgroundColor: on ? colors.ink : 'transparent',
        }}>
          {on ? <Text style={{ color: '#fff', fontSize: 14 }}>✓</Text> : null}
        </View>
        {hideLabel ? null : <Body>{label}</Body>}
      </Row>
    </Pressable>
  );
}

function Editor({ vid, importId, product, onDone, onChanged }: {
  vid: string; importId: string; product: PdfImportProduct; onDone: () => void; onChanged: () => void;
}) {
  const [title, setTitle] = useState(product.title ?? '');
  const [description, setDescription] = useState(product.description ?? '');
  const [price, setPrice] = useState(priceText(product.price));
  const [compareAt, setCompareAt] = useState(priceText(product.compare_at_price));
  const [moq, setMoq] = useState(priceText(product.min_order_qty));
  const [stock, setStock] = useState(priceText(product.stock));
  const [deliveryDays, setDeliveryDays] = useState(priceText(product.delivery_days));
  const [returnable, setReturnable] = useState<'default' | 'yes' | 'no'>(
    product.returnable === true ? 'yes' : product.returnable === false ? 'no' : 'default',
  );
  const [sku, setSku] = useState(product.sku ?? '');
  const [productType, setProductType] = useState(product.product_type ?? '');
  const [tags, setTags] = useState((product.tags ?? []).join(', '));
  const [variantPrices, setVariantPrices] = useState(() => (product.variants ?? []).map((v) => priceText(v.price)));
  const [images, setImages] = useState(product.images ?? []);

  /** Only what was changed, so untouched text is never rewritten. */
  const changes = (): PdfProductPatch => {
    const out: PdfProductPatch = {};
    if (!title.trim()) throw new Error('Give the product a name.');
    if (title !== (product.title ?? '')) out.title = title.trim();
    if (description !== (product.description ?? '')) out.description = description.trim();
    const amount = (t: string, label = 'price') => {
      const n = parsePrice(t);
      if (n === undefined) throw new Error(`"${t}" isn't a valid ${label}. Use numbers only.`);
      return n;
    };
    const whole = (t: string, min: number, label: string) => {
      const clean = t.trim();
      if (!clean) return null;
      const n = Number(clean);
      if (!Number.isInteger(n) || n < min) throw new Error(`${label} must be a whole number (${min} or more).`);
      return n;
    };
    if (price !== priceText(product.price)) out.price = amount(price, 'price');
    if (compareAt !== priceText(product.compare_at_price)) out.compare_at_price = amount(compareAt, 'compare-at price');
    if (moq !== priceText(product.min_order_qty)) out.min_order_qty = whole(moq, 1, 'MOQ');
    if (stock !== priceText(product.stock)) out.stock = whole(stock, 0, 'Stock');
    if (deliveryDays !== priceText(product.delivery_days)) out.delivery_days = whole(deliveryDays, 1, 'Delivery days');
    const wasRet = product.returnable === true ? 'yes' : product.returnable === false ? 'no' : 'default';
    if (returnable !== wasRet) out.returnable = returnable === 'yes' ? true : returnable === 'no' ? false : null;
    if (sku !== (product.sku ?? '')) out.sku = sku.trim() || null;
    if (productType !== (product.product_type ?? '')) out.product_type = productType.trim() || null;
    if (tags !== (product.tags ?? []).join(', ')) out.tags = tags.split(',').map((t) => t.trim()).filter(Boolean);
    const variants = product.variants ?? [];
    if (variants.some((v, i) => variantPrices[i] !== priceText(v.price))) {
      out.variants = variants.map((v, i) => ({ option1_value: v.option1_value ?? '', price: amount(variantPrices[i], 'variant price') }));
    }
    if (JSON.stringify(images) !== JSON.stringify(product.images ?? [])) out.images = images;
    return out;
  };

  const save = useMutation({
    mutationFn: async (then: 'save' | 'send') => {
      const patch = changes();
      if (Object.keys(patch).length) await storeApi.patchPdfProduct(vid, importId, product.key, patch);
      if (then === 'save') return null;
      return storeApi.sendPdfProducts(vid, importId, [product.key]);
    },
    onSuccess: (r) => {
      if (!r) showToast('Saved');
      else if (r.needs_price.length) return Alert.alert('Add a price', 'Your changes are saved. Add a price before sending.');
      else if (r.errors.length) return Alert.alert('Not sent', r.errors.join('\n'));
      else showToast(sendSummary(r));
      onDone();
    },
    onError: (e: Error) => Alert.alert('Could not save', e.message),
    onSettled: onChanged,
  });
  const remove = useMutation({
    mutationFn: () => storeApi.patchPdfProduct(vid, importId, product.key, { removed: true }),
    onSuccess: () => { onChanged(); onDone(); },
    onError: (e: Error) => Alert.alert('Could not remove', e.message),
  });
  const addPhotos = useMutation({
    mutationFn: async () => {
      const room = MAX_PHOTOS - images.length;
      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'], allowsMultipleSelection: room > 1, selectionLimit: room, quality: 0.8,
      });
      if (r.canceled) return [];
      const files = r.assets.slice(0, room).map((a, i) => ({ uri: a.uri, name: a.fileName || `product-${i}.jpg`, type: a.mimeType || 'image/jpeg' }));
      return (await storeApi.uploadPdfImages(vid, importId, files)).urls;
    },
    onSuccess: (urls) => setImages((prev) => [...prev, ...urls].slice(0, MAX_PHOTOS)),
    onError: (e: Error) => Alert.alert('Could not add photos', e.message),
  });
  const working = save.isPending || remove.isPending || addPhotos.isPending;

  return (
    <View style={{ paddingBottom: 24, gap: 4 }}>
      <Input label="Name" value={title} onChangeText={setTitle} maxLength={200} />
      <Input label={product.variants?.length ? 'Price (₹), used for options with none' : 'Price (₹)'}
        value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
      <Input label="Compare-at / MRP (₹)" value={compareAt} onChangeText={setCompareAt} keyboardType="decimal-pad" placeholder="Optional" />
      <Input label="MOQ (Minimum order quantity)" value={moq} onChangeText={setMoq} keyboardType="number-pad" placeholder="1" />
      <Input label="Stock / Quantity" value={stock} onChangeText={setStock} keyboardType="number-pad" placeholder="Optional" />
      <Input label="Delivery days" value={deliveryDays} onChangeText={setDeliveryDays} keyboardType="number-pad" placeholder="Vendor default" />
      <Input label="SKU" value={sku} onChangeText={setSku} maxLength={100} placeholder="Optional" />
      <Input label="Product type / Category" value={productType} onChangeText={setProductType} maxLength={120} placeholder="e.g. Candles, Hampers" />
      <Input label="Tags (comma-separated)" value={tags} onChangeText={setTags} maxLength={300} placeholder="e.g. diwali, handmade" />
      <View style={{ marginVertical: 6, gap: 6 }}>
        <Body muted style={{ fontSize: 13 }}>Returnable</Body>
        <Row style={{ gap: 8 }}>
          {(['default', 'yes', 'no'] as const).map((opt) => (
            <View key={opt} style={{ flex: 1 }}>
              <Button
                title={opt === 'default' ? 'Default' : opt === 'yes' ? 'Yes' : 'No'}
                kind={returnable === opt ? 'primary' : 'ghost'}
                onPress={() => setReturnable(opt)}
              />
            </View>
          ))}
        </Row>
      </View>
      {(product.variants ?? []).map((v, i) => (
        <Input key={i} label={`${v.option1_value || v.sku || `Option ${i + 1}`} price (₹)`} keyboardType="decimal-pad"
          value={variantPrices[i]} onChangeText={(t) => setVariantPrices((prev) => prev.map((x, n) => (n === i ? t : x)))} />
      ))}
      <Input label="Description" value={description} onChangeText={setDescription} maxLength={2000} multiline
        style={{ minHeight: 90, textAlignVertical: 'top' }} />
      <Body muted style={{ fontSize: 13 }}>Photos ({images.length}/{MAX_PHOTOS}). The first one is the cover.</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 8 }}>
        {images.map((u, i) => (
          <View key={`${u}-${i}`} style={{ alignItems: 'center', gap: 4 }}>
            <ProductImage uri={u} size={72} />
            <Pressable hitSlop={8} accessibilityRole="button" onPress={() => setImages(images.filter((_, n) => n !== i))}>
              <Body style={{ fontSize: 12, color: colors.danger }}>Remove</Body>
            </Pressable>
            {i > 0 ? (
              <Pressable hitSlop={8} accessibilityRole="button" onPress={() => setImages([u, ...images.filter((_, n) => n !== i)])}>
                <Body style={{ fontSize: 12 }}>Make cover</Body>
              </Pressable>
            ) : null}
          </View>
        ))}
      </View>
      {images.length < MAX_PHOTOS ? (
        <ActionButton title="Add photos" kind="ghost" disabled={working} loading={addPhotos.isPending} onPress={() => addPhotos.mutate()} />
      ) : null}
      <View style={{ height: 12 }} />
      <ActionButton title="Save & send for approval" disabled={working} loading={save.isPending && save.variables === 'send'} onPress={() => save.mutate('send')} />
      <ActionButton title="Save" kind="ghost" disabled={working} loading={save.isPending && save.variables === 'save'} onPress={() => save.mutate('save')} />
      <Button title="Remove product" kind="danger" disabled={working} loading={remove.isPending} onPress={() => remove.mutate()} />
    </View>
  );
}
