import React from 'react';
import { Pressable, Text, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts } from '@tgc/ui';

export function BriefCard() {
  return (
    <Pressable style={s.card} onPress={() => router.push('/brief')} testID="brief-card">
      <Text style={s.title}>Prefer to tell us? Send a brief</Text>
      <Text style={s.body}>A few words about them, and we'll compose a gift.</Text>
      <Text style={s.next}>Next: we compose a gift you can add to your cart in one tap.</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { marginTop: 20, padding: 20, backgroundColor: colors.sand, borderRadius: 4 },
  title: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  body: { fontFamily: fonts.sans, color: colors.muted, marginTop: 6 },
  next: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginTop: 8 },
});
