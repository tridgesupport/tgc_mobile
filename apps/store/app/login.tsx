import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { PORTAL_URL, useAuth } from '@tgc/core';
import { Body, Button, Input, Title, colors } from '@tgc/ui';

export default function Login() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Redirect href="/" />;

  const submit = async () => {
    if (!email || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError('');
    try {
      await login(email, password);
    } catch (e: any) {
      setError(e?.message || 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.cream }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
        <Title style={{ fontSize: 38, marginBottom: 4 }}>TGC Store</Title>
        <Body muted style={{ marginBottom: 28 }}>Sign in to manage your orders and catalogue.</Body>
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={submit} />
        {error ? <Body style={{ color: colors.danger, marginBottom: 12 }}>{error}</Body> : null}
        <Button title="Sign in" onPress={submit} loading={busy} />
        <View style={{ height: 16 }} />
        <Button title="New vendor? Register on the web" kind="ghost" onPress={() => WebBrowser.openBrowserAsync(PORTAL_URL)} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
