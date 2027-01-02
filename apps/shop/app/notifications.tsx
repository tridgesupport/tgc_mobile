import React, { useCallback, useEffect } from 'react';
import { FlatList, Pressable, Text, View, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, fonts, EmptyState, ErrorRetry, Skeleton, radius } from '@tgc/ui';
import { PAD } from '../src/ui';
import { LIVE, ServerNotification, notificationsApi } from '../src/api';
import { SignInPrompt } from '../src/live/SignInPrompt';
import { useAuth, useData } from '../src/session';

export default function Notifications() {
  return LIVE ? <LiveNotices /> : <DeviceNotices />;
}

/** The website's wording (gift-collective notifications page). */
const BESPOKE: Record<string, string> = {
  bespoke_accepted: 'A maker picked up your request',
  bespoke_message: 'A maker sent you a message',
  bespoke_product: 'A maker added a gift for you',
  bespoke_ordered: 'Your custom gift was ordered',
  bespoke_expired: 'Your request expired without a maker',
};
type Row = { id: string; at: string | number; title: string; body?: string; href?: string; unread?: boolean };

function fromServer(n: ServerNotification): Row {
  const row = { id: n.id, at: n.createdAt };
  if (n.kind === 'gift_ready' && n.compositionId) return { ...row, title: 'Your gift is ready', body: n.title, href: `/gift/${n.compositionId}` };
  if (BESPOKE[n.kind] && n.requestId) return { ...row, title: BESPOKE[n.kind], body: n.title, href: `/bespoke/${n.requestId}` };
  return { ...row, title: n.title || 'An update on your account' };
}

/** Updates from the account, plus this phone's own hamper-picture notices. */
function LiveNotices() {
  const { user } = useAuth();
  const { notices, markRead } = useData();
  const q = useQuery({ queryKey: ['notifications', user?.email], queryFn: notificationsApi.list, enabled: !!user, staleTime: 0 });
  useFocusEffect(useCallback(() => { if (user) q.refetch(); }, [user?.email])); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => markRead(), []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!user) return <SignInPrompt text="Sign in to see your updates." />;
  if (!q.data) return <View style={{ padding: PAD }}>{q.error ? <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} /> : <Skeleton count={4} />}</View>;
  const local: Row[] = notices.filter(n => n.id.startsWith('hamper-')).map(n => ({ ...n, unread: !n.read }));
  const rows = [...q.data.map(fromServer), ...local].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return <List rows={rows} refreshing={q.isRefetching} onRefresh={() => q.refetch()} />;
}

/** Demo mode: notices live on the phone. */
function DeviceNotices() {
  const { notices, markRead } = useData();
  // mark read when leaving the screen, so unread highlights show while viewing
  useEffect(() => () => markRead(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return <List rows={notices.map(n => ({ ...n, unread: !n.read }))} />;
}

function List({ rows, refreshing, onRefresh }: { rows: Row[]; refreshing?: boolean; onRefresh?: () => void }) {
  return (
    <FlatList data={rows} keyExtractor={n => n.id} contentContainerStyle={{ padding: PAD, gap: 10 }}
      refreshing={refreshing} onRefresh={onRefresh}
      ListEmptyComponent={<EmptyState text="Nothing new. Order, gift and maker updates will appear here." action={{ label: 'Back to Home', onPress: () => router.navigate('/(tabs)'), testID: 'notices-empty-home' }} />}
      renderItem={({ item: n }) => (
        <Pressable style={[s.card, n.unread && { borderColor: colors.gold }]} onPress={() => n.href && router.push(n.href as never)} testID={`notice-${n.id}`}>
          <Text style={s.t}>{n.title}</Text>
          {n.body ? <Text style={s.b}>{n.body}</Text> : null}
          <Text style={s.at}>{new Date(n.at).toLocaleString()}</Text>
        </Pressable>
      )} />
  );
}
const s = StyleSheet.create({
  card: { padding: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: radius.card, gap: 3 },
  t: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  b: { fontFamily: fonts.sans, fontSize: 16, color: colors.muted },
  at: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: 2 },
});
