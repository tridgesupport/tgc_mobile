import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, FlatList, View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator, KeyboardAvoidingView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, fonts, Button, formatINR, ReportLink } from '@tgc/ui';
import { api, ApiError, imgSource, LIVE, safetyApi } from '../../src/api';
import { findApi } from '../../src/mock/api';
import { PAD } from '../../src/ui';
import {
  buildAssistantCopy, buildBespokeDraft, buildChatHistory, buildContextualQuery, countGiftRounds, getActiveUserTexts,
  isBespokeTurn, isFinderResponseBlocked, MAX_GIFT_CHATS, MAX_QUERY_LEN, MAX_RECOMMENDED_CARDS, pickExamples,
  placeholderFor, REFINEMENT_CHIPS, resolveCardsFromFinderResponse, resolveEffectiveBudget,
  type BespokeOffer, type ChatBespokeDraft, type ChatMessage, type FindApiResponse, type FindCard,
} from '../../src/findChat';

// The website's budget buttons.
const BUDGETS: [string, number | null][] = [['Any', null], ['Under ₹1,000', 1000], ['Under ₹2,500', 2500], ['Under ₹5,000', 5000], ['Under ₹10,000', 10000]];
// The finder can take a while (and longer when it is waking up).
const TIMEOUT_MS = 90_000;

type AssistantMsg = Extract<ChatMessage, { role: 'assistant' }>;

/** The finder through the site, or the demo catalogue when the app isn't live. */
async function ask(body: { query: string; message: string; history: ReturnType<typeof buildChatHistory>; budget: number | null }, signal: AbortSignal): Promise<FindApiResponse> {
  if (LIVE) return api<FindApiResponse>('/api/find/find', { body: { ...body, answered: true }, signal });
  const r = await findApi(body.query, true);
  return { view: 'results', results: (r.results ?? []).map(x => ({ id: x.id, slug: x.slug, title: x.title, brand: x.brand, price: x.price, image: x.image })) };
}

export default function Find() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [budget, setBudget] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [examples, setExamples] = useState(() => pickExamples(4));
  const [lastBespoke, setLastBespoke] = useState<BespokeOffer | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const activeUserTexts = useMemo(() => getActiveUserTexts(messages), [messages]);
  // Rounds that showed gifts drive "Gift chat n of 3"; clarifying turns don't use them up.
  const completedTurns = useMemo(() => countGiftRounds(messages), [messages]);
  const isBespokeReached = useMemo(() => messages.some(m => m.role === 'assistant' && m.kind === 'bespoke'), [messages]);

  const add = (m: ChatMessage) => setMessages(prev => [...prev, m]);

  // Step for step the web's sendMessage (FindGift.tsx), without its catalogue fallback.
  const send = async (rawText: string, overrideBudget?: number | null) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const baseBudget = overrideBudget !== undefined ? overrideBudget : budget;
    const nextTurn = activeUserTexts.length + 1;
    const bespokeNow = isBespokeTurn(completedTurns + 1);
    const history = buildChatHistory(messages);
    const allUserTexts = [...activeUserTexts, text];
    const effectiveBudget = resolveEffectiveBudget(allUserTexts, baseBudget, text);
    if (effectiveBudget !== null && effectiveBudget !== budget) setBudget(effectiveBudget);

    add({ id: `u-${Date.now()}-${nextTurn}`, role: 'user', turn: nextTurn, text, budget: effectiveBudget });
    setInput('');

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const aid = `a-${Date.now()}-${nextTurn}`;

    // Past three gift rounds: hand the whole chat over as a bespoke brief for makers.
    if (bespokeNow) {
      add({
        id: aid, role: 'assistant', turn: nextTurn, kind: 'bespoke',
        intro: !isBespokeReached
          ? "You've shared three rounds of ideas with me. For something this specific, our independent makers can craft a bespoke gift tailored to everything you've described."
          : "I've updated your bespoke brief with those extra details so our makers have the full picture.",
        bespokeDraft: buildBespokeDraft(allUserTexts, effectiveBudget, lastBespoke),
      });
      return;
    }

    setLoading(true);
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const data = await ask({ query: buildContextualQuery(allUserTexts, MAX_QUERY_LEN), message: text.slice(0, MAX_QUERY_LEN), history, budget: effectiveBudget }, ctrl.signal);
      if (data.bespoke) setLastBespoke(data.bespoke);
      const guardrailBlocked = isFinderResponseBlocked(data);
      const cards = resolveCardsFromFinderResponse(data, MAX_RECOMMENDED_CARDS);
      const copy = buildAssistantCopy(nextTurn, allUserTexts, data, cards.length > 0);
      add({
        id: aid, role: 'assistant', turn: nextTurn, kind: 'gifts', intro: copy.intro, remembering: copy.remembering, notes: copy.notes, cards,
        ...(!guardrailBlocked && data.follow_up ? { followUp: data.follow_up } : {}),
        ...(guardrailBlocked ? { guardrailBlocked: true } : {}),
      });
    } catch (err) {
      // "New chat" (or a newer message) cancelled this one: say nothing. Our own timeout is an error.
      if (abortRef.current !== ctrl) return;
      const timedOut = ctrl.signal.aborted;
      const msg = timedOut
        ? 'The gift finder is taking too long. Please try again.'
        : err instanceof ApiError && err.status > 0 && !err.body?.error
          ? "We couldn't reach the gift finder right now. Please try again."
          : (err as Error)?.message || "We couldn't reach the gift finder. Please check your connection and try again.";
      add({ id: aid, role: 'assistant', turn: nextTurn, kind: 'error', intro: msg, errorText: text });
    } finally {
      clearTimeout(timer);
      if (abortRef.current === ctrl) setLoading(false);
    }
  };

  // "Try again" after an error: drop the failed exchange and send the same words again.
  const retry = (m: AssistantMsg) => {
    if (loading || !m.errorText) return;
    const text = m.errorText;
    setMessages(prev => {
      const i = prev.findIndex(x => x.id === m.id);
      return i > 0 ? prev.slice(0, i - 1) : prev;
    });
    // Let the trimmed list land before send() reads it.
    setTimeout(() => setRetryText(text), 0);
  };
  const [retryText, setRetryText] = useState<string | null>(null);
  useEffect(() => { if (retryText) { setRetryText(null); void send(retryText); } }, [retryText]);

  const resetChat = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setLoading(false);
    setMessages([]);
    setInput('');
    setBudget(null);
    setLastBespoke(null);
    setExamples(pickExamples(4));
  };

  // "Describe it instead" from Shop search sends the typed words straight away, like the web's ?q=.
  const { q: prefill } = useLocalSearchParams<{ q?: string }>();
  useEffect(() => {
    if (!prefill) return;
    router.setParams({ q: '' });
    resetChat();
    setPrefillText(prefill);
  }, [prefill]);
  const [prefillText, setPrefillText] = useState<string | null>(null);
  useEffect(() => { if (prefillText && messages.length === 0) { setPrefillText(null); void send(prefillText); } }, [prefillText, messages.length]);

  // Keep the newest message in view.
  useEffect(() => {
    if (messages.length) setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
  }, [messages.length, loading]);

  const askVendors = (d: ChatBespokeDraft) => router.push({
    pathname: '/bespoke/new',
    params: {
      title: d.title, brief: d.brief, occasion: d.occasion ?? '',
      budgetMin: d.budgetMin ? String(d.budgetMin) : '', budgetMax: d.budgetMax ? String(d.budgetMax) : '',
    },
  });

  const composer = (docked: boolean) => (
    <View style={[s.composer, docked && s.composerDocked]}>
      <View style={s.inputRow}>
        <TextInput testID="find-input" value={input} onChangeText={setInput} multiline maxLength={MAX_QUERY_LEN}
          placeholder={placeholderFor(completedTurns)} placeholderTextColor={colors.muted}
          style={[s.input, { minHeight: docked ? 40 : 72 }]} />
        <Pressable testID="find-send" accessibilityRole="button" accessibilityLabel="Send message" disabled={loading || !input.trim()}
          onPress={() => void send(input)} style={[s.send, (loading || !input.trim()) && { opacity: 0.4 }]}>
          <Text style={s.sendText}>{loading ? 'Sending…' : isBespokeReached ? 'Update brief' : 'Send'}</Text>
        </Pressable>
      </View>
      <View style={s.composerFoot}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 6 }} style={{ flex: 1 }}>
          {BUDGETS.map(([label, value]) => (
            <Pressable key={label} testID={`budget-${value ?? 'any'}`} accessibilityState={{ selected: budget === value }}
              style={[s.budget, budget === value && s.budgetOn]} onPress={() => setBudget(value)}>
              <Text style={[s.budgetText, budget === value && { color: colors.cream }]}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <Text style={s.counter}>{input.length}/{MAX_QUERY_LEN}</Text>
      </View>
    </View>
  );

  const renderCard = (card: FindCard) => {
    const priceText = card.price_label || (card.price != null ? formatINR(card.price) : 'Price on request');
    const image = card.image ? (card.image.startsWith('http') ? card.image : `/api/find/${card.image}`) : null;
    return (
      <Pressable key={card.id} testID={`find-card-${card.id}`} style={s.card}
        onPress={() => router.push(card.slug ? `/product/${card.slug}` : `/product/id:${card.id}`)}>
        <View style={s.thumbWrap}>
          {image ? <Image source={imgSource(image)} style={s.thumb} contentFit="cover" /> : <Text style={s.eyebrow}>No image</Text>}
          {card.conf ? <View style={s.conf}><Text style={s.confText}>{card.conf === 'good' ? 'Great match' : 'Close idea'}</Text></View> : null}
        </View>
        <Text style={s.cardTitle} numberOfLines={2}>{card.title}</Text>
        {card.brand ? <Text style={s.cardBrand} numberOfLines={1}>{card.brand}</Text> : null}
        <Text style={s.price}>{priceText}</Text>
        {card.outside_budget ? <Text style={s.above}>Above budget</Text> : null}
        {card.reason ? <Text style={s.reason} numberOfLines={2}>{card.reason}</Text> : null}
      </Pressable>
    );
  };

  const renderMessage = ({ item: msg, index }: { item: ChatMessage; index: number }) => {
    if (msg.role === 'user') {
      return (
        <View style={s.userRow} testID="find-msg-user">
          <View style={s.userBubble}>
            <Text style={s.userLabel}>
              {msg.turn <= MAX_GIFT_CHATS ? `Chat ${msg.turn} of ${MAX_GIFT_CHATS}` : 'Follow-up'}
              {msg.budget ? ` · Up to ${formatINR(msg.budget)}` : ''}
            </Text>
            <Text style={s.userText}>{msg.text}</Text>
          </View>
        </View>
      );
    }
    const isLatest = index === messages.length - 1 && !loading;
    const chips = REFINEMENT_CHIPS[msg.turn];
    const cards = msg.cards?.slice(0, MAX_RECOMMENDED_CARDS) ?? [];
    return (
      <View style={s.botRow}>
        <View style={s.avatar}><Text style={s.avatarText}>✦</Text></View>
        <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
          <Text style={s.intro}>{msg.intro}</Text>
          {msg.followUp ? <Text testID="find-follow-up" style={s.followUp}>{msg.followUp}</Text> : null}
          {msg.notes?.length ? <View style={s.notes}>{msg.notes.map((n, i) => <Text key={i} style={s.note}>{n}</Text>)}</View> : null}
          {msg.kind === 'error' && msg.errorText && isLatest ? (
            <Button title="Try again" kind="ghost" onPress={() => retry(msg)} style={{ alignSelf: 'flex-start' }} testID="find-retry" />
          ) : null}
          {msg.kind === 'gifts' && cards.length ? (
            <View testID="find-cards">
              <Text style={s.eyebrow}>{cards.length} {cards.length === 1 ? 'recommendation' : 'recommendations'}</Text>
              <View style={s.grid}>{cards.map(renderCard)}</View>
            </View>
          ) : null}
          {msg.kind === 'gifts' ? (
            <ReportLink onReport={(reason, note) => safetyApi.report({ targetType: 'ai_result', targetId: msg.id, reason,
              note: [note, `Shown: ${msg.intro} ${cards.map(c => c.title).join(', ')}`].filter(Boolean).join(' | ') })} />
          ) : null}
          {msg.kind === 'gifts' && isLatest && chips ? (
            <View>
              <Text style={s.eyebrow}>Refine in chat {msg.turn + 1} of {MAX_GIFT_CHATS}</Text>
              <View style={s.chips}>
                {chips.map((chip, i) => (
                  <Pressable key={chip} testID={`find-refine-${i}`} style={s.chip} onPress={() => void send(chip)}>
                    <Text style={s.chipText}>+ {chip}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          {msg.kind === 'bespoke' && msg.bespokeDraft ? (
            <View style={s.bespoke} testID="find-bespoke">
              <View style={s.bespokeTop}>
                <Text style={s.eyebrow}>✦ Bespoke · Ask our vendors</Text>
                {msg.bespokeDraft.occasion ? <View style={s.pill}><Text style={s.pillText}>{msg.bespokeDraft.occasion}</Text></View> : null}
              </View>
              <Text style={s.bespokeTitle}>Let our makers craft something just for them</Text>
              <Text style={s.muted}>We've put together your brief from this chat. Send it to our independent artisans — the first two to take it will chat with you here and add your custom gift to our catalogue.</Text>
              <View style={s.notes}>
                <Text style={s.briefText}>
                  {msg.bespokeDraft.brief}
                  {msg.bespokeDraft.budgetMax ? `\nBudget: Up to ${formatINR(msg.bespokeDraft.budgetMax)}` : ''}
                </Text>
              </View>
              <Button title="Ask our vendors →" onPress={() => askVendors(msg.bespokeDraft!)} testID="find-ask-vendors" />
              <Button title="Start a new gift chat" kind="ghost" onPress={resetChat} />
            </View>
          ) : null}
        </View>
      </View>
    );
  };

  if (messages.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView contentContainerStyle={s.welcome} keyboardShouldPersistTaps="handled">
            <Text style={s.title}>Who are we gifting today?</Text>
            <Text style={s.sub}>Tell me who it's for and refine across up to three chats. Still not quite right after three? I'll connect you with our vendors for a bespoke piece.</Text>
            {composer(false)}
            <Text style={[s.eyebrow, { marginTop: 24, textAlign: 'center' }]}>Try asking</Text>
            <View style={[s.chips, { justifyContent: 'center' }]}>
              {examples.map(ex => (
                <Pressable key={ex} style={s.chip} onPress={() => void send(ex)}><Text style={s.chipText}>{ex}</Text></Pressable>
              ))}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <View style={s.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View style={[s.avatar, { backgroundColor: colors.ink, borderColor: colors.ink }]}><Text style={s.avatarText}>✦</Text></View>
            <View>
              <Text style={s.eyebrow}>Gift Finder</Text>
              <Text style={s.headerTitle}>{isBespokeReached ? 'Bespoke Concierge' : `Gift chat ${Math.min(completedTurns, MAX_GIFT_CHATS)} of ${MAX_GIFT_CHATS}`}</Text>
              <View style={s.progress} accessibilityLabel="Chat progress">
                {[1, 2, 3].map(step => <View key={step} style={[s.dot, completedTurns >= step && { backgroundColor: colors.ink }]} />)}
                <View style={[s.bespokePill, isBespokeReached && { borderColor: colors.gold, backgroundColor: colors.card }]}>
                  <Text style={[s.bespokePillText, isBespokeReached && { color: colors.ink }]}>Bespoke</Text>
                </View>
              </View>
            </View>
          </View>
          <Pressable testID="find-new-chat" onPress={resetChat} style={s.newChat}><Text style={s.newChatText}>New chat</Text></Pressable>
        </View>
        <FlatList ref={listRef} data={messages} keyExtractor={m => m.id} renderItem={renderMessage}
          contentContainerStyle={{ padding: PAD, gap: 24, paddingBottom: 16 }} keyboardShouldPersistTaps="handled"
          ListFooterComponent={loading ? (
            <View style={s.botRow}>
              <View style={s.avatar}><Text style={s.avatarText}>✦</Text></View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator color={colors.gold} />
                <Text style={s.muted}>Looking through the collection…</Text>
              </View>
            </View>
          ) : undefined} />
        {composer(true)}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  welcome: { padding: PAD, paddingTop: 32, paddingBottom: 40 },
  title: { fontFamily: fonts.serif, fontSize: 34, color: colors.ink, textAlign: 'center' },
  sub: { fontFamily: fonts.sans, color: colors.muted, marginTop: 8, marginBottom: 20, fontSize: 15, textAlign: 'center', lineHeight: 21 },
  muted: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14, lineHeight: 20 },
  eyebrow: { fontFamily: fonts.sans, fontSize: 10, letterSpacing: 1.6, color: colors.muted, textTransform: 'uppercase', marginBottom: 6 },

  composer: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.sand, borderRadius: 16, padding: 12 },
  composerDocked: { marginHorizontal: PAD, marginBottom: 8, paddingVertical: 8 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, maxHeight: 120, fontFamily: fonts.sans, fontSize: 16, color: colors.ink, textAlignVertical: 'top', paddingVertical: 6 },
  send: { height: 40, paddingHorizontal: 16, borderRadius: 20, backgroundColor: colors.ink, justifyContent: 'center' },
  sendText: { fontFamily: fonts.sansMedium, fontSize: 12, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.cream },
  composerFoot: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.sand },
  budget: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: colors.sand },
  budgetOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  budgetText: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.muted },
  counter: { fontFamily: fonts.sans, fontSize: 11, color: colors.muted },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.sand, backgroundColor: colors.card },
  chipText: { fontFamily: fonts.sans, fontSize: 13, color: colors.ink },

  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: PAD, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.sand },
  headerTitle: { fontFamily: fonts.serif, fontSize: 21, color: colors.ink, marginTop: -4 },
  progress: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  dot: { width: 20, height: 6, borderRadius: 3, backgroundColor: colors.sand },
  bespokePill: { marginLeft: 4, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 10, borderWidth: 1, borderColor: colors.sand },
  bespokePillText: { fontFamily: fonts.sans, fontSize: 9, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.muted },
  newChat: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: colors.sand, backgroundColor: colors.card },
  newChatText: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.muted },

  userRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  userBubble: { maxWidth: '85%', backgroundColor: colors.ink, borderRadius: 16, borderBottomRightRadius: 4, paddingHorizontal: 16, paddingVertical: 12 },
  userLabel: { fontFamily: fonts.sans, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.sand, marginBottom: 4 },
  userText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.cream },

  botRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  avatar: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.gold, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.gold, fontSize: 14 },
  intro: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.ink },
  followUp: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 22, color: colors.ink },
  notes: { borderWidth: 1, borderColor: colors.sand, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 4 },
  note: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card: { width: '47%' },
  thumbWrap: { width: '100%', aspectRatio: 1, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center' },
  thumb: { width: '100%', height: '100%' },
  conf: { position: 'absolute', left: 8, top: 8, backgroundColor: colors.card, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  confText: { fontFamily: fonts.sans, fontSize: 10, color: colors.ink },
  cardTitle: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 19, color: colors.ink, marginTop: 8 },
  cardBrand: { fontFamily: fonts.serif, fontStyle: 'italic', fontSize: 15, color: colors.muted },
  price: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink, marginTop: 2 },
  above: { fontFamily: fonts.sans, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: colors.danger, marginTop: 2 },
  reason: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 15, color: colors.muted, marginTop: 3 },

  bespoke: { borderWidth: 1, borderColor: colors.gold, borderRadius: 16, backgroundColor: colors.card, padding: 16, gap: 12 },
  bespokeTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  pill: { borderWidth: 1, borderColor: colors.sand, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 2 },
  pillText: { fontFamily: fonts.sans, fontSize: 11, color: colors.ink },
  bespokeTitle: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 28, color: colors.ink },
  briefText: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.ink },
});
