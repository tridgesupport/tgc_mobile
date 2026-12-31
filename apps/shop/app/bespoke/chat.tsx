import React, { useEffect, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Linking, Pressable, Text, TextInput, View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, Button, EmptyState, ErrorRetry, Skeleton, formatINR, CallBar, useAgoraCall, isUnanswered, SafetySheet } from '@tgc/ui';
import { BespokeMessage, bespokeApi, imgSource, safetyApi } from '../../src/api';
import { BespokeGate, takeCall, useFocused } from '../../src/Bespoke';
import { PAD } from '../../src/ui';

export default function BespokeChat() {
  return <BespokeGate>{email => <Thread email={email} />}</BespokeGate>;
}

function Thread({ email }: { email: string }) {
  const { id, recipient, name } = useLocalSearchParams<{ id: string; recipient: string; name?: string }>();
  const { top, bottom } = useSafeAreaInsets();
  const client = useQueryClient();
  const focused = useFocused();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // null: closed; '' : the conversation; otherwise one message.
  const [report, setReport] = useState<string | null>(null);
  const refresh = useRef(() => {});
  const phone = useAgoraCall({
    side: 'customer', refresh: () => refresh.current(),
    post: (action, callId) => bespokeApi.call(id, recipient, action, callId),
    ring: { rid: id, recipientId: recipient, from: name || 'The maker' },
  });
  // A live call keeps being checked after another screen is opened on top.
  const watching = focused || !!phone.call;
  const q = useQuery({
    queryKey: ['bespoke-chat', email, id, recipient],
    queryFn: async () => {
      const at = phone.mark();
      const r = await bespokeApi.messages(id, recipient, !focused);
      phone.sync(r.call ?? null, at);
      return r;
    },
    enabled: watching, staleTime: 0, refetchInterval: watching ? 5000 : false,
  });
  refresh.current = () => { void q.refetch(); };
  // "Call" on the request screen opens the chat and rings straight away, once the chat has been read.
  useEffect(() => {
    if (!q.data || !q.isFetchedAfterMount || !takeCall(recipient)) return;
    if (q.data.open && !q.data.call) void phone.connect();
  }, [recipient, q.data, q.isFetchedAfterMount]);
  // Reading the thread marks it read, so the request screen's unread count is out of date.
  useEffect(() => { if (q.data) client.invalidateQueries({ queryKey: ['bespoke'] }); }, [q.data?.messages.length]);

  const send = async () => {
    setBusy(true); setError('');
    try { await bespokeApi.send(id, recipient, text.trim()); setText(''); await q.refetch(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={top + 56}>
      <Stack.Screen options={{
        title: name || 'Chat',
        headerRight: () => (q.data && !phone.call ? (
          <View style={{ flexDirection: 'row', gap: 20 }}>
            <Pressable onPress={() => setReport('')} hitSlop={10} accessibilityRole="button" testID="chat-report">
              <Text style={[s.link, { color: colors.muted }]}>Report</Text>
            </Pressable>
            {q.data.open ? (
              <Pressable onPress={() => { void phone.connect(); }} disabled={phone.busy} hitSlop={10} accessibilityRole="button" testID="chat-call">
                <Text style={s.link}>Call</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null),
      }} />
      <CallBar state={phone} name={name || 'the maker'} />
      {q.data ? (q.data.messages.length ? (
        // Inverted: the newest message stays in view above the keyboard.
        <FlatList inverted data={[...q.data.messages].reverse()} keyExtractor={m => m.id} renderItem={({ item }) => <Bubble m={item} onReport={item.sender === 'maker' ? () => setReport(item.id) : undefined} onCallBack={q.data.open && !phone.call ? () => { void phone.connect(); } : undefined} />}
          contentContainerStyle={{ padding: PAD, gap: 10 }} keyboardShouldPersistTaps="handled" />
      ) : <View style={{ flex: 1 }}><EmptyState text="No messages yet. Say hello." /></View>)
        : <View style={{ flex: 1 }}>{q.error ? <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} /> : <Skeleton height={60} />}</View>}
      {q.data ? (
        <View style={[s.bar, { paddingBottom: bottom + 8 }]}>
          {error ? <Text style={s.error}>{error}</Text> : null}
          {q.data.open ? (
            <View style={s.compose}>
              <TextInput value={text} onChangeText={setText} placeholder="Write a message" placeholderTextColor={colors.muted} multiline maxLength={1500} style={s.input} testID="chat-input" />
              <Button title="Send" loading={busy} disabled={!text.trim()} onPress={send} testID="chat-send" />
            </View>
          ) : <Text style={[s.closed, { paddingBottom: bottom + 10 }]} testID="chat-closed">{q.data.blockedBy === 'customer' ? 'You blocked this conversation. Tap Report to unblock.' : q.data.blockedBy ? 'This conversation is blocked.' : 'This conversation is closed.'}</Text>}
        </View>
      ) : null}
      <SafetySheet visible={report !== null} onClose={() => setReport(null)}
        title={report ? 'Report message' : undefined}
        onReport={(reason, note) => safetyApi.report({ targetType: report ? 'message' : 'conversation', targetId: report || recipient, requestId: id, recipientId: recipient, reason, note })}
        block={report ? undefined : {
          blockedBy: q.data?.blockedBy ?? null, me: 'customer', name: name || 'the maker',
          set: async blocked => { await bespokeApi.block(id, recipient, blocked); await q.refetch(); },
        }} />
    </KeyboardAvoidingView>
  );
}

const sentAt = (m: BespokeMessage) => new Date(m.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

function Bubble({ m, onCallBack, onReport }: { m: BespokeMessage; onCallBack?: () => void; onReport?: () => void }) {
  const mine = m.sender === 'customer';
  const p = m.kind === 'product' ? m.product : null;
  if (m.kind === 'call') return (
    <Text style={[s.time, s.callLine]}>
      {m.body} · {sentAt(m)}
      {onCallBack && isUnanswered(m.body) ? <Text style={s.link} onPress={onCallBack} accessibilityRole="button" testID="chat-call-back">{'  '}Call back</Text> : null}
    </Text>
  );
  return (
    // Long-press a maker's message to report it.
    <Pressable style={[s.bubble, mine ? s.mine : s.theirs]} onLongPress={onReport} testID={`chat-message-${m.sender}`}>
      {p ? (
        <Pressable style={s.product} onPress={() => router.push(`/product/id:${p.id}`)} testID={`chat-product-${p.id}`}>
          {p.image ? <Image source={imgSource('/api/image?url=' + encodeURIComponent(p.image))} style={s.thumb} contentFit="contain" /> : null}
          <View style={{ flex: 1 }}>
            <Text style={s.productName}>{p.title}</Text>
            {p.price != null ? <Text style={s.time}>{formatINR(p.price)}</Text> : null}
            <Text style={s.link}>View and buy →</Text>
          </View>
        </Pressable>
      ) : null}
      {m.body ? <Text style={s.body}>{m.body}</Text> : null}
      {m.attachments?.map(a => a.type === 'image' ? (
        <Pressable key={a.url} onPress={() => Linking.openURL(a.url)}><Image source={{ uri: a.url }} style={s.attach} contentFit="contain" /></Pressable>
      ) : <Text key={a.url} style={s.link} onPress={() => Linking.openURL(a.url)}>{a.name}</Text>)}
      <Text style={s.time}>{sentAt(m)}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  callLine: { alignSelf: 'center', textAlign: 'center' },
  bubble: { maxWidth: '85%', borderRadius: 12, padding: 10, gap: 6, borderWidth: 1, borderColor: colors.sand },
  mine: { alignSelf: 'flex-end', backgroundColor: colors.sand },
  theirs: { alignSelf: 'flex-start', backgroundColor: colors.card },
  body: { fontFamily: fonts.sans, fontSize: 15, color: colors.ink },
  time: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  link: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.gold },
  product: { flexDirection: 'row', gap: 10, width: 240, alignItems: 'center' },
  thumb: { width: 64, height: 64, borderRadius: 6, backgroundColor: colors.sand },
  productName: { fontFamily: fonts.serif, fontSize: 18, color: colors.ink },
  attach: { width: 200, height: 200, borderRadius: 8, backgroundColor: colors.sand },
  bar: { paddingHorizontal: PAD, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.sand, backgroundColor: colors.card },
  compose: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, maxHeight: 120, minHeight: 46, fontFamily: fonts.sans, fontSize: 16, color: colors.ink, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.sand, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
  closed: { fontFamily: fonts.sans, color: colors.muted, textAlign: 'center', paddingVertical: 10 },
  error: { fontFamily: fonts.sans, color: colors.danger, fontSize: 13, marginBottom: 6 },
});
