import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { colors, fonts, Badge, Button, formatINR } from '@tgc/ui';
import { BespokeRequest, LIVE } from './api';
import { PAD } from './ui';
import { useAuth } from './session';

/** True while this screen is the one on top: queries stop polling when it isn't. */
export function useFocused() {
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  return focused;
}

/** Bespoke needs an account on the live site. Shows why it can't be used, or the screen. */
export function BespokeGate({ children }: { children: (email: string) => React.ReactNode }) {
  const { user } = useAuth();
  if (LIVE && user) return <>{children(user.email ?? user.id)}</>;
  return (
    <View style={{ padding: PAD, gap: 12 }}>
      <Text style={s.muted}>{LIVE ? 'Sign in to ask our makers for something made just for you.' : 'Bespoke requests need the live app.'}</Text>
      {LIVE ? <Button title="Sign in" onPress={() => router.push('/login')} testID="bespoke-signin" />
        : <Button title="Back to Home" kind="ghost" onPress={() => router.navigate('/(tabs)')} testID="demo-home" />}
    </View>
  );
}

// "Call" on the request screen rings once the chat opens. Held in memory, so a link can't start a call.
let callWanted = '';
export const wantCall = (recipient: string) => { callWanted = recipient; };
export const takeCall = (recipient: string) => { const wanted = callWanted === recipient; if (wanted) callWanted = ''; return wanted; };

export const day = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });

export function budgetText(r: BespokeRequest) {
  if (r.budgetMin && r.budgetMax) return `${formatINR(r.budgetMin)} to ${formatINR(r.budgetMax)}`;
  if (r.budgetMax) return `Around ${formatINR(r.budgetMax)}`;
  return r.budgetMin ? `From ${formatINR(r.budgetMin)}` : null;
}

export function StatusBadge({ r }: { r: BespokeRequest }) {
  return <Badge text={r.statusLabel} tone={r.status === 'ordered' || r.status === 'in_chat' ? 'ok' : r.status === 'open' ? 'warn' : 'neutral'} />;
}

const s = StyleSheet.create({ muted: { fontFamily: fonts.sans, color: colors.muted, fontSize: 15 } });
