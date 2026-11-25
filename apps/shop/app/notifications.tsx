import React, { useEffect } from 'react';
import { FlatList, Pressable, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, EmptyState } from '@tgc/ui';
import { PAD } from '../src/ui';
import { useData } from '../src/session';

export default function Notifications() {
  const { notices, markRead } = useData();
  // mark read when leaving the screen, so unread highlights show while viewing
  useEffect(() => () => markRead(), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <FlatList data={notices} keyExtractor={n => n.id} contentContainerStyle={{ padding: PAD, gap: 10 }}
      ListEmptyComponent={<EmptyState text="Nothing new." />}
      renderItem={({ item: n }) => (
        <Pressable style={[s.card, !n.read && { borderColor: colors.gold }]} onPress={() => n.href && router.push(n.href as never)}>
          <Text style={s.t}>{n.title}</Text>
          <Text style={s.b}>{n.body}</Text>
          <Text style={s.at}>{new Date(n.at).toLocaleString()}</Text>
        </Pressable>
      )} />
  );
}
const s = StyleSheet.create({
  card: { padding: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.sand, borderRadius: 4, gap: 3 },
  t: { fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink },
  b: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  at: { fontFamily: fonts.sans, fontSize: 11, color: colors.muted, marginTop: 2 },
});
