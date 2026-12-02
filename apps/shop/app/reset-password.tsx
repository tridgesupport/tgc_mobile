import React, { useState } from 'react';
import { ScrollView, Text, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, fonts, Button, Input, Body } from '@tgc/ui';
import { authApi } from '../src/api';
import { parseLink } from '../src/links';
import { PAD } from '../src/ui';

/** Opened by the emailed reset link, or by hand to paste it. */
export default function ResetPassword() {
  const params = useLocalSearchParams<{ email?: string; token?: string }>();
  const [typedEmail, setEmail] = useState(params.email ?? '');
  const [pasted, setPasted] = useState('');
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const link = params.token ? { token: params.token, email: params.email } : parseLink(pasted);
  const email = (link.email ?? typedEmail).trim();
  const toLogin = () => { if (router.canDismiss()) router.dismissAll(); router.replace('/(tabs)'); router.push('/login'); };

  const submit = async () => {
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== again) return setError("The passwords don't match.");
    setBusy(true); setError('');
    try { await authApi.reset(email, link.token, password); setDone(true); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  if (done) return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 12 }}>
      <Text style={s.title} testID="reset-done">Password changed</Text>
      <Body muted>Sign in with your new password.</Body>
      <Button title="Sign in" onPress={toLogin} testID="reset-signin" />
    </ScrollView>
  );

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 4, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>Set a new password</Text>
      {params.token ? null : <Input label="Link from the email" value={pasted} onChangeText={setPasted} autoCapitalize="none" autoCorrect={false} testID="reset-link" />}
      {link.email
        ? <Body muted style={{ marginBottom: 12 }}>Account: {link.email}</Body>
        : <Input label="Email" value={typedEmail} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" testID="reset-email" />}
      <Input label="New password (8 characters or more)" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" testID="reset-password" />
      <Input label="New password again" value={again} onChangeText={setAgain} secureTextEntry autoCapitalize="none" testID="reset-again" />
      {error ? <Text style={s.error} testID="reset-error">{error}</Text> : null}
      <Button title="Change password" onPress={submit} loading={busy} disabled={!email || !link.token || !password || !again} testID="reset-submit" />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink, marginBottom: 12 },
  error: { fontFamily: fonts.sans, color: colors.danger, fontSize: 14, marginBottom: 10 },
});
