import React, { useState } from 'react';
import { ScrollView, Text, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import { colors, fonts, Button, Input, Body } from '@tgc/ui';
import { authApi } from '../src/api';
import { PAD } from '../src/ui';
import { useAuth } from '../src/session';

export default function Login() {
  const { signIn } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const submit = async () => {
    setBusy(true); setError('');
    try {
      const r = mode === 'login' ? await authApi.login(email.trim(), password) : await authApi.register(name.trim(), email.trim(), password);
      await signIn(r.token, r.user);
      router.back();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 12 }} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>{mode === 'login' ? 'Welcome back' : 'Create your account'}</Text>
      {mode === 'register' ? <Input label="Name" value={name} onChangeText={setName} testID="name" /> : null}
      <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" testID="email" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" testID="password" />
      {error ? <Text style={s.error} testID="login-error">{error}</Text> : null}
      {info ? <Text style={s.info}>{info}</Text> : null}
      <Button title={mode === 'login' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} disabled={!email || !password} />
      {mode === 'login' ? <Pressable onPress={async () => { setError(''); if (!email.trim()) return setError('Enter your email first.'); try { await authApi.forgot(email.trim()); setInfo('If that email has an account, a reset link is on its way.'); } catch (e) { setError((e as Error).message); } }} testID="forgot"><Body muted style={{ textAlign: 'center' }}>Forgot password?</Body></Pressable> : null}
      <Pressable onPress={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }} testID="toggle-mode">
        <Body muted style={{ textAlign: 'center', marginTop: 8 }}>{mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}</Body>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 30, color: colors.ink, marginBottom: 8 },
  error: { fontFamily: fonts.sans, color: colors.danger, fontSize: 14 },
  info: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14 },
});
