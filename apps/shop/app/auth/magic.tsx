import React, { useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, fonts, Button, Body } from '@tgc/ui';
import { authApi } from '../../src/api';
import { PAD } from '../../src/ui';
import { useAuth } from '../../src/session';

const toLogin = () => { if (router.canDismiss()) router.dismissAll(); router.replace('/(tabs)'); router.push('/login'); };

/**
 * Where an emailed sign-in link lands. Signing in waits for a tap: anyone can send a link,
 * so the customer must see which account it opens.
 */
export default function MagicLink() {
  const { email, token } = useLocalSearchParams<{ email?: string; token?: string }>();
  const { user, signIn, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const confirm = async () => {
    setBusy(true); setError('');
    try {
      const r = await authApi.magicVerify(email!, token!);
      // The old account's session, push token and cached data go first.
      if (user && user.id !== r.user.id) await signOut();
      await signIn(r.token, r.user);
      if (router.canDismiss()) router.dismissAll();
      router.replace('/(tabs)');
    } catch (e) { setError((e as Error).message); setBusy(false); }
  };

  const broken = !email || !token;
  return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 12 }}>
      {broken || error ? <>
        <Text style={s.title}>That link didn't work</Text>
        <Text style={s.error} testID="magic-error">{error || 'This sign-in link is incomplete.'}</Text>
        <Button title="Back to sign in" onPress={toLogin} testID="magic-back" />
      </> : <>
        <Text style={s.title}>Sign in as {email}?</Text>
        {user && user.email?.toLowerCase() !== email.toLowerCase() ? <Body muted>You will be signed out of {user.email ?? 'your current account'}.</Body> : null}
        <Body muted>Only continue if you asked for this link.</Body>
        <Button title="Sign in" onPress={confirm} loading={busy} testID="magic-confirm" />
        <Button title="Cancel" kind="ghost" onPress={() => router.replace('/(tabs)')} disabled={busy} />
      </>}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink },
  error: { fontFamily: fonts.sans, color: colors.danger, fontSize: 14 },
});
