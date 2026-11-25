import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { Body, Button, ErrorRetry, Input, ProductImage, Row, Skeleton, colors } from '@tgc/ui';

export default function Thread() {
  const { rid } = useLocalSearchParams<{ rid: string }>();
  const { user } = useAuth();
  const vid = user!.vendor_id!;
  const qc = useQueryClient();
  const [text, setText] = useState('');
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
        <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: colors.sand, backgroundColor: colors.cream }}>
          {files.length > 0 && <Body muted>{files.length} photo(s) attached</Body>}
          <Input placeholder="Write a message" value={text} onChangeText={setText} multiline maxLength={1500} />
          <Row>
            <Button title="Photo" kind="ghost" onPress={pick} style={{ flex: 1 }} />
            <Button title="Send" onPress={() => send.mutate()} loading={send.isPending} disabled={!canSend} style={{ flex: 2 }} />
          </Row>
        </View>
      ) : (
        <Body muted style={{ padding: 16, textAlign: 'center' }}>This conversation is closed.</Body>
      )}
    </KeyboardAvoidingView>
  );
}
