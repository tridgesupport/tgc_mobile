import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { storeApi, useAuth } from '@tgc/core';
import { Body, Button, Input, Title, colors, LegalLinks } from '@tgc/ui';

type Mode = 'password' | 'code' | 'link';
const TABS: { key: Mode; label: string }[] = [
  { key: 'password', label: 'Password' },
  { key: 'code', label: 'Email code' },
  { key: 'link', label: 'Magic link' },
];

export default function Login() {
  const { user, login, setSession } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [magic, setMagic] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (user) return <Redirect href="/" />;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    setInfo('');
    try { await fn(); } catch (e: any) { setError(e?.message || 'Something went wrong.'); } finally { setBusy(false); }
  };

  const signIn = () => {
    if (!email || !password) return setError('Enter your email and password.');
    return run(() => login(email, password));
  };
  const sendCode = () => {
    if (!email) return setError('Enter your email first.');
    return run(async () => { await storeApi.otpRequest(email.trim()); setSent(true); setInfo('We emailed you a code.'); });
  };
  const verifyCode = () => {
    if (!code) return setError('Enter the code from your email.');
    return run(async () => { const r = await storeApi.otpVerify(email.trim(), code.trim()); await setSession(r.token, r.user); });
  };
  const sendLink = () => {
    if (!email) return setError('Enter your email first.');
    return run(async () => { await storeApi.magicLink(email.trim()); setSent(true); setInfo('We emailed you a sign-in link. Paste the token from it below.'); });
  };
  const useMagic = () => {
    if (!magic) return setError('Paste the token from the link.');
    return run(async () => {
      const m = magic.match(/token=([^&\s]+)/);
      const r = await storeApi.magicLogin(m ? decodeURIComponent(m[1]) : magic.trim());
      await setSession(r.token, r.user);
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
        <Title style={{ fontSize: 38, marginBottom: 4 }}>TGC Store</Title>
        <Body muted style={{ marginBottom: 20 }}>Sign in to manage your orders and catalogue.</Body>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
          {TABS.map((t) => (
            <View key={t.key} style={{ flex: 1 }}>
              <Button title={t.label} kind={mode === t.key ? 'primary' : 'ghost'} onPress={() => { setMode(t.key); setSent(false); setError(''); setInfo(''); }} />
            </View>
          ))}
        </View>
        <Input testID="login.email" label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        {mode === 'password' && (
          <Input testID="login.password" label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={signIn} />
        )}
        {mode === 'code' && sent && <Input label="6-digit code" value={code} onChangeText={setCode} keyboardType="number-pad" onSubmitEditing={verifyCode} />}
        {mode === 'link' && sent && <Input label="Link or token" value={magic} onChangeText={setMagic} autoCapitalize="none" />}
        {error ? <Body style={{ color: colors.danger, marginBottom: 12 }}>{error}</Body> : null}
        {info ? <Body muted style={{ marginBottom: 12 }}>{info}</Body> : null}
        {mode === 'password' && <Button testID="login.submit" title="Sign in" onPress={signIn} loading={busy} />}
        {mode === 'code' && (sent
          ? <><Button title="Verify and sign in" onPress={verifyCode} loading={busy} /><View style={{ height: 8 }} /><Button title="Send a new code" kind="ghost" onPress={sendCode} /></>
          : <Button title="Email me a code" onPress={sendCode} loading={busy} />)}
        {mode === 'link' && (sent
          ? <><Button title="Sign in with link" onPress={useMagic} loading={busy} /><View style={{ height: 8 }} /><Button title="Send again" kind="ghost" onPress={sendLink} /></>
          : <Button title="Email me a link" onPress={sendLink} loading={busy} />)}
        <View style={{ height: 16 }} />
        {mode === 'password' && <Button title="Forgot password?" kind="ghost" onPress={() => router.push('/forgot')} />}
        <Button title="New vendor? Create an account" kind="ghost" onPress={() => router.push('/register-account')} />
        <LegalLinks agree />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
