import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { storeApi, useAuth } from '@tgc/core';
import { Body, Button, Input, Title, colors, LegalLinks } from '@tgc/ui';

export default function RegisterAccount() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email.');
    if (pw.length < 8) return setError('Use at least 8 characters.');
    if (pw !== pw2) return setError('Passwords do not match.');
    setBusy(true); setError('');
    try {
      const r = await storeApi.register(email.trim(), pw);
      if (r.token && r.user) {
        await setSession(r.token, r.user);
        router.replace('/');
      } else router.replace('/login');
    } catch (e: any) {
      setError(e?.message || 'Could not create the account.');
    } finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
        <Title style={{ marginBottom: 4 }}>Create your account</Title>
        <Body muted style={{ marginBottom: 20 }}>Next you will tell us about your brand and bank details.</Body>
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
        <Input label="Password" value={pw} onChangeText={setPw} secureTextEntry />
        <Input label="Confirm password" value={pw2} onChangeText={setPw2} secureTextEntry onSubmitEditing={submit} />
        {error ? <Body style={{ color: colors.danger, marginBottom: 12 }}>{error}</Body> : null}
        <Button title="Create account" onPress={submit} loading={busy} />
        <View style={{ height: 12 }} />
        <Button title="Back to sign in" kind="ghost" onPress={() => router.replace('/login')} />
        <LegalLinks agree />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
