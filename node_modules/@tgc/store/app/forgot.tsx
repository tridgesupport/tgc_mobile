import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { storeApi } from '@tgc/core';
import { Body, Button, Input, Title, colors } from '@tgc/ui';

export default function Forgot() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [pw, setPw] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(''); setInfo('');
    try { await fn(); } catch (e: any) { setError(e?.message || 'Something went wrong.'); } finally { setBusy(false); }
  };
  const send = () => email ? run(async () => { await storeApi.forgotPassword(email.trim()); setSent(true); setInfo('If that email has an account, a reset link is on its way. Paste the token from it below.'); }) : setError('Enter your email.');
  const reset = () => {
    if (!token) return setError('Paste the token from the email.');
    if (pw.length < 8) return setError('Use at least 8 characters.');
    return run(async () => {
      const m = token.match(/token=([^&\s]+)/);
      await storeApi.resetPassword(m ? decodeURIComponent(m[1]) : token.trim(), pw);
      router.replace('/login');
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
        <Title style={{ marginBottom: 8 }}>Reset password</Title>
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        {sent && <>
          <Input label="Link or token from the email" value={token} onChangeText={setToken} autoCapitalize="none" />
          <Input label="New password" value={pw} onChangeText={setPw} secureTextEntry />
        </>}
        {error ? <Body style={{ color: colors.danger, marginBottom: 12 }}>{error}</Body> : null}
        {info ? <Body muted style={{ marginBottom: 12 }}>{info}</Body> : null}
        {sent ? <Button title="Set new password" onPress={reset} loading={busy} /> : <Button title="Email me a reset link" onPress={send} loading={busy} />}
        <View style={{ height: 12 }} />
        <Button title="Back to sign in" kind="ghost" onPress={() => router.replace('/login')} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
