import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View, Text, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, fonts, Button, Body, EmptyState, ErrorRetry } from '@tgc/ui';
import { ApiError, briefApi, LIVE } from '../../src/api';
import { SignInPrompt } from '../../src/live/SignInPrompt';
import { PAD } from '../../src/ui';
import { useAuth } from '../../src/session';

const WAIT_MS = 3 * 60_000;

export default function Results() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  if (!LIVE) return <EmptyState text="Briefs need the live shop. This is a demo build." action={{ label: 'Back to Home', onPress: () => router.navigate('/(tabs)'), testID: 'demo-home' }} />;
  if (!user) return <SignInPrompt text="Sign in to see your gift." />;
  return <Waiting id={id} userId={user.id} />;
}

/** Asks every 2 seconds until the gift is composed, for 3 minutes at a time. */
function Waiting({ id, userId }: { id: string; userId: string }) {
  const [round, setRound] = useState(0);
  const [late, setLate] = useState(false);
  useEffect(() => {
    setLate(false);
    const t = setTimeout(() => setLate(true), WAIT_MS);
    return () => clearTimeout(t);
  }, [round]);

  const q = useQuery({
    queryKey: ['brief', userId, id],
    queryFn: () => briefApi.status(id),
    refetchInterval: query => (late || (query.state.data && query.state.data.status !== 'submitted') ? false : 2000),
    staleTime: 0,
    retry: false,
  });
  const ready = q.data?.status === 'composed' ? q.data.compositionId : null;
  useEffect(() => { if (ready) router.replace(`/gift/${ready}`); }, [ready]);

  const newBrief = <Button title="Send a new brief" onPress={() => router.replace('/brief')} testID="brief-again" />;
  if (q.error instanceof ApiError && q.error.status === 404) return <View style={s.page}><EmptyState text="We couldn't find that brief." />{newBrief}</View>;
  if (q.data?.status === 'failed') return <View style={s.page}><EmptyState text="We couldn't compose a gift from that brief. Try telling us a little more." />{newBrief}</View>;
  if (late) return (
    <View style={s.page}>
      <EmptyState text="This is taking longer than usual." />
      <Button title="Keep waiting" onPress={() => { setRound(r => r + 1); void q.refetch(); }} testID="keep-waiting" />
      <Button title="Send a new brief" kind="ghost" onPress={() => router.replace('/brief')} />
    </View>
  );
  // A failed check is retried by the next poll; only show it if we have never had an answer.
  if (q.isError && !q.data) return <ErrorRetry message={q.error.message} onRetry={() => { void q.refetch(); }} />;

  return (
    <View style={[s.page, s.center]} testID="composing">
      <ActivityIndicator color={colors.ink} size="large" />
      <Text style={s.title}>Composing your gift</Text>
      <Body muted style={{ textAlign: 'center' }}>This usually takes under a minute.</Body>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, padding: PAD, gap: 12 },
  center: { alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink },
});
