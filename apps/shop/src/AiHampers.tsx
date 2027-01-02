import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, fonts, Button, ErrorRetry, formatINR, radius } from '@tgc/ui';
import { ApiError, HamperSummary, hamperApi, imgSource } from './api';
import { useAuth, useData } from './session';

/** The caller's AI hampers, re-read every few seconds while the screen is open and `waiting` says a picture is due. */
export function useHampers(waiting: (all: HamperSummary[]) => boolean, enabled = true) {
  const { user } = useAuth();
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  return useQuery({
    queryKey: ['hampers', user?.email],
    queryFn: () => hamperApi.list(),
    enabled: !!user && enabled && focused,
    staleTime: 0,
    refetchInterval: q => (focused && q.state.data && waiting(q.state.data) ? 4000 : false),
  });
}

export const pictureProblem = (h: { error: string | null }) => (h.error && /used up/i.test(h.error) ? h.error : 'This picture could not be made.');

/** One hamper: its picture (or why there is none yet), name and total. */
export function HamperCard({ h, openable = h.status === 'ready' }: { h: HamperSummary; openable?: boolean }) {
  return (
    <Pressable style={s.card} disabled={!openable} onPress={() => router.push(`/ai-hamper/${h.id}`)} testID={`hamper-${h.status}-${h.id}`}>
      {h.image ? <Image source={imgSource(h.image)} style={s.pic} contentFit="contain" /> : (
        <View style={[s.pic, s.wait]}>
          {h.status === 'generating' ? <ActivityIndicator color={colors.gold} /> : null}
          <Text style={s.muted}>{h.status === 'generating' ? 'Arranging your hamper…' : pictureProblem(h)}</Text>
        </View>
      )}
      <Text style={s.name}>{h.title}</Text>
      {h.totalInr ? <Text style={s.price}>{formatINR(h.totalInr)}</Text> : null}
      {openable ? <Text style={s.view}>View hamper</Text> : null}
    </Pressable>
  );
}

type Props = { request: string; budget: number | null; productIds: string[] };

/** One AI hamper made from a search, shown under its results. */
export function AiHampers(props: Props) {
  const { user } = useAuth();
  return (
    <View style={s.panel}>
      <Text style={s.h}>A hamper designed for you</Text>
      {user ? <Batch {...props} email={user.email} /> : (
        <>
          <Text style={s.muted}>Sign in and we will design a hamper from your search.</Text>
          <Button title="Sign in" onPress={() => router.push('/login')} style={{ marginTop: 12 }} />
        </>
      )}
    </View>
  );
}

function Batch({ request, budget, productIds, email }: Props & { email: string | null }) {
  const { trackHamper } = useData();
  // A query, not a mutation, so coming back to the same search shows its batch instead of spending another picture.
  const start = useQuery({
    queryKey: ['hamper-start', email, request, budget],
    queryFn: () => hamperApi.start({ request, budget, productIds, count: 1 }).then(r => {
      // The watcher says when it is ready, from any screen.
      if (r.batchId && r.ids.length) trackHamper({ batchId: r.batchId, email, at: Date.now() });
      return r;
    }).catch(e => {
      // 409: a hamper is already being made, so show that one.
      if (e instanceof ApiError && e.status === 409) return null;
      throw e;
    }),
    staleTime: Infinity, gcTime: Infinity, retry: false, refetchOnReconnect: false,
  });
  const busy = start.data === null;
  const ids = start.data?.ids;
  const pick = (all: HamperSummary[]) => (busy
    ? all.filter(h => h.batchId === all[0]?.batchId)
    : (ids ?? []).flatMap(id => all.find(h => h.id === id) ?? []));
  const list = useHampers(all => pick(all).some(h => h.status === 'generating'), busy || !!ids?.length);

  if (start.error) return <ErrorRetry message={(start.error as Error).message} onRetry={() => start.refetch()} />;
  if (start.data && !start.data.ids.length) return <Text style={s.muted}>{start.data.message}</Text>;
  const shown = list.data ? pick(list.data) : [];
  if (!shown.length) {
    if (list.error) return <ErrorRetry message={(list.error as Error).message} onRetry={() => list.refetch()} />;
    return <View style={s.starting}><ActivityIndicator color={colors.gold} /><Text style={s.muted}>Designing your hamper…</Text></View>;
  }
  return (
    <>
      <Text style={s.muted}>{busy ? 'Your last hamper is still being made.' : start.data?.message || 'The picture takes about 30 seconds.'}</Text>
      {shown.map(h => <HamperCard key={h.id} h={h} />)}
    </>
  );
}

const s = StyleSheet.create({
  panel: { marginTop: 32 },
  h: { fontFamily: fonts.serif, fontSize: 24, color: colors.ink },
  starting: { marginTop: 16, alignItems: 'center' },
  card: { marginTop: 14, padding: 10, backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line },
  pic: { width: '100%', aspectRatio: 1, borderRadius: radius.control, backgroundColor: colors.sand },
  wait: { alignItems: 'center', justifyContent: 'center', padding: 20 },
  muted: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 6, textAlign: 'center' },
  name: { fontFamily: fonts.serif, fontSize: 20, color: colors.ink, marginTop: 10 },
  price: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink, marginTop: 2 },
  view: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink, marginTop: 6 },
});
