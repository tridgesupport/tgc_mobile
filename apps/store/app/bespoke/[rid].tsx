import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { ActionButton, Body, Button, ErrorRetry, Input, ProductImage, Row, Skeleton, colors } from '@tgc/ui';

export default function Thread() {
  const { rid } = useLocalSearchParams<{ rid: string }>();
  const { user } = useAuth();
  const vid = user!.vendor_id!;
  const qc = useQueryClient();
  const { bottom } = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [creating, setCreating] = useState(false);
  const [pt, setPt] = useState('');
  const [pd, setPd] = useState('');
  const [pp, setPp] = useState('');
  const [pimgs, setPimgs] = useState<{ uri: string; name: string; type: string }[]>([]);
  const [files, setFiles] = useState<{ uri: string; name: string; type: string }[]>([]);
  const q = useQuery({
    queryKey: ['thread', vid, rid], queryFn: () => storeApi.bespokeMessages(vid, rid), refetchInterval: 15_000,
  });
  const send = useMutation({
    mutationFn: () => storeApi.bespokeSend(vid, rid, text.trim(), files),
    onSuccess: () => {
      setText('');
      setFiles([]);
      qc.invalidateQueries({ queryKey: ['thread', vid, rid] });
      qc.invalidateQueries({ queryKey: ['bespoke', vid] });
    },
    onError: (e: Error) => Alert.alert('Could not send', e.message),
  });
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.7,
    });
    if (r.canceled) return;
    setFiles(r.assets.slice(0, 5).map((a, i) => ({ uri: a.uri, name: a.fileName || `photo-${i}.jpg`, type: a.mimeType || 'image/jpeg' })));
  };
  const pickProductImages = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 6, quality: 0.8 });
    if (r.canceled) return;
    setPimgs(r.assets.slice(0, 6).map((a, i) => ({ uri: a.uri, name: a.fileName || `product-${i}.jpg`, type: a.mimeType || 'image/jpeg' })));
  };
  const createProduct = useMutation({
    mutationFn: async () => {
      const price = Number(pp);
      if (!pt.trim()) throw new Error('Give the product a name.');
      if (!(price > 0)) throw new Error('Give a price above zero.');
      if (!pimgs.length) throw new Error('Add at least one picture.');
      const up = await storeApi.bespokeUpload(vid, rid, pimgs);
      return storeApi.bespokeCreateProduct(vid, rid, { title: pt.trim(), description: pd.trim(), price, images: up.urls });
    },
    onSuccess: () => {
      setCreating(false); setPt(''); setPd(''); setPp(''); setPimgs([]);
      qc.invalidateQueries({ queryKey: ['thread', vid, rid] });
    },
    onError: (e: Error) => Alert.alert('Could not create product', e.message),
  });
  if (q.isLoading) return <Skeleton />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const d = q.data!;
  const canSend = d.open && (text.trim().length > 0 || files.length > 0);
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: d.title || 'Bespoke chat' }} />
      <FlashList
        data={d.messages}
        keyExtractor={(m: any) => m.id}
        contentContainerStyle={{ padding: 16 }}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        renderItem={({ item }: { item: any }) => {
          const mine = item.sender === 'maker';
          return (
            <View style={{
              alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', borderRadius: 12, padding: 10,
              backgroundColor: mine ? colors.ink : colors.card, borderWidth: 1, borderColor: colors.sand,
            }}>
              {item.kind === 'product' ? <Body style={{ color: mine ? '#fff' : colors.ink, fontWeight: '600' }}>Product sent to the customer</Body> : null}
              {item.body ? <Body style={{ color: mine ? '#fff' : colors.ink }}>{item.body}</Body> : null}
              {(item.attachments || []).map((a: any) =>
                a.type?.startsWith('image')
                  ? <ProductImage key={a.url} uri={a.url} size={140} />
                  : <Body key={a.url} muted>{a.name}</Body>)}
            </View>
          );
        }}
      />
      {d.open ? (
        <View style={{ padding: 12, paddingBottom: bottom + 12, borderTopWidth: 1, borderTopColor: colors.sand, backgroundColor: colors.cream }}>
          {files.length > 0 && <Body muted>{files.length} photo(s) attached</Body>}
          {creating && (
            <View style={{ marginBottom: 8 }}>
              <Input label="Product name" value={pt} onChangeText={setPt} />
              <Input label="Description" value={pd} onChangeText={setPd} multiline />
              <Input label="Price (₹)" value={pp} onChangeText={setPp} keyboardType="decimal-pad" />
              <Button title={pimgs.length ? `${pimgs.length} picture(s) chosen` : 'Choose pictures (up to 6)'} kind="ghost" onPress={pickProductImages} />
              <ActionButton title="Create product and send to customer" onPress={() => createProduct.mutate()} loading={createProduct.isPending} />
            </View>
          )}
          <Input placeholder="Write a message" value={text} onChangeText={setText} multiline maxLength={1500} />
          <Row>
            <Button title="Photo" kind="ghost" onPress={pick} style={{ flex: 1 }} />
            <Button title={creating ? 'Cancel' : 'Product'} kind="ghost" onPress={() => setCreating(!creating)} style={{ flex: 1 }} />
            <View style={{ flex: 2 }}><ActionButton title="Send" onPress={() => send.mutate()} loading={send.isPending} disabled={!canSend} /></View>
          </Row>
        </View>
      ) : (
        <Body muted style={{ padding: 16, textAlign: 'center' }}>This conversation is closed.</Body>
      )}
    </KeyboardAvoidingView>
  );
}
