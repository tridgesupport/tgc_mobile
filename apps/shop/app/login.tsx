import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View, StyleSheet, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, fonts, Button, Input, Body, Segmented, LegalLinks } from '@tgc/ui';
import { authApi, User } from '../src/api';
import { parseLink } from '../src/links';
import { PAD } from '../src/ui';
import { useAuth } from '../src/session';

type Method = 'password' | 'phone' | 'link';
const METHODS: { value: Method; label: string }[] = [
  { value: 'password', label: 'Password' },
  { value: 'phone', label: 'Phone code' },
  { value: 'link', label: 'Email link' },
];
const RESEND_SECONDS = 30;
/** Screens a sign-in may continue to (from `?next=`), e.g. the cart's "Sign in to checkout". */
const NEXT_ALLOWED = new Set(['/checkout']);

export default function Login() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { signIn } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [method, setMethod] = useState<Method>('password');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [wait, setWait] = useState(0);
  /** Set when a new phone number also needs an email. */
  const [emailToken, setEmailToken] = useState('');
  const [linkSent, setLinkSent] = useState(false);
  const [pasted, setPasted] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(''); setInfo('');
    try { await fn(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const done = async (r: { token: string; user: User }) => {
    await signIn(r.token, r.user);
    router.back();
    // Only known in-app screens: never follow an arbitrary link after sign-in.
    if (next && NEXT_ALLOWED.has(next)) router.push(next as never);
  };

  const submit = () => run(async () =>
    done(mode === 'login' ? await authApi.login(email.trim(), password) : await authApi.register(name.trim(), email.trim(), password)));

  const forgot = () => {
    if (!email.trim()) { setInfo(''); return setError('Enter your email first.'); }
    return run(async () => { await authApi.forgot(email.trim()); setInfo('If that email has an account, a reset link is on its way.'); });
  };

  const sendCode = () => run(async () => {
    await authApi.otpSend(phone.trim());
    setCodeSent(true); setOtp(''); setEmailToken(''); setWait(RESEND_SECONDS); setInfo('We sent a code to your phone.');
  });
  const verifyCode = () => run(async () => {
    const r = await authApi.otpVerify(phone.trim(), otp.trim(), emailToken || undefined, emailToken ? email.trim() : undefined);
    if (r.needsEmail) { setEmailToken(r.token); setInfo('Add your email to finish creating your account.'); return; }
    await done(r);
  });

  const sendLink = () => run(async () => {
    await authApi.magicSend(email.trim());
    setLinkSent(true); setInfo('Check your email on this phone and tap the link.');
  });
  const openLink = () => {
    const link = parseLink(pasted);
    const to = link.email ?? email.trim();
    if (!to) { setInfo(''); return setError('Enter the email the link was sent to.'); }
    // The same confirmation as a tapped link: it shows which account the link opens.
    setError(''); setInfo('');
    router.push({ pathname: '/auth/magic', params: { email: to, token: link.token } });
  };

  const switchMethod = (m: Method) => { setMethod(m); setError(''); setInfo(''); };
  const current: Method = mode === 'register' ? 'password' : method;

  return (
    <ScrollView contentContainerStyle={{ padding: PAD, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <Text style={s.title}>{mode === 'login' ? 'Welcome back' : 'Create your account'}</Text>
      {mode === 'login' ? <View style={{ marginHorizontal: -PAD }}><Segmented options={METHODS} value={method} onChange={switchMethod} /></View> : null}
      {mode === 'register' ? <Input label="Name" value={name} onChangeText={setName} testID="name" /> : null}

      {current === 'password' ? <>
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" testID="email" />
        <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" testID="password" />
      </> : null}

      {current === 'phone' ? <>
        <Input label="Mobile number" value={phone} onChangeText={v => { setPhone(v); setCodeSent(false); setEmailToken(''); }} keyboardType="phone-pad" maxLength={15} testID="phone" />
        {codeSent ? <Input label="6-digit code" value={otp} onChangeText={v => setOtp(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} testID="otp" /> : null}
        {emailToken ? <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" testID="otp-email" /> : null}
      </> : null}

      {current === 'link' ? <>
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" testID="link-email" />
        {linkSent ? <Input label="Or paste the link here" value={pasted} onChangeText={setPasted} autoCapitalize="none" autoCorrect={false} testID="link-paste" /> : null}
      </> : null}

      {error ? <Text style={s.error} testID="login-error">{error}</Text> : null}
      {info ? <Text style={s.info}>{info}</Text> : null}

      {current === 'password' ? (
        <Button title={mode === 'login' ? 'Sign in' : 'Create account'} onPress={submit} loading={busy} disabled={!email || !password} />
      ) : null}
      {current === 'phone' ? (codeSent ? <>
        <Button title="Verify and sign in" onPress={verifyCode} loading={busy} disabled={otp.length !== 6 || (!!emailToken && !email.trim())} testID="otp-verify" />
        <Button title={wait > 0 ? `Resend code in ${wait}s` : 'Resend code'} kind="ghost" onPress={sendCode} disabled={wait > 0 || busy} testID="otp-resend" />
      </> : (
        <Button title="Send code" onPress={sendCode} loading={busy} disabled={phone.replace(/\D/g, '').length < 10} testID="otp-send" />
      )) : null}
      {current === 'link' ? (linkSent ? <>
        <Button title="Sign in with link" onPress={openLink} disabled={!pasted.trim()} testID="link-verify" />
        <Button title="Send again" kind="ghost" onPress={sendLink} disabled={busy || !email.trim()} />
      </> : (
        <Button title="Email me a link" onPress={sendLink} loading={busy} disabled={!email.trim()} testID="link-send" />
      )) : null}

      {mode === 'login' && method === 'password' ? <>
        <Pressable onPress={forgot} testID="forgot"><Body muted style={{ textAlign: 'center' }}>Forgot password?</Body></Pressable>
        <Pressable onPress={() => router.push({ pathname: '/reset-password', params: { email: email.trim() } })} testID="have-reset-link">
          <Body muted style={{ textAlign: 'center' }}>I have the reset link</Body>
        </Pressable>
      </> : null}
      <Pressable onPress={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setInfo(''); }} testID="toggle-mode">
        <Body muted style={{ textAlign: 'center', marginTop: 8 }}>{mode === 'login' ? 'New here? Create an account' : 'Have an account? Sign in'}</Body>
      </Pressable>
      <LegalLinks agree />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 32, color: colors.ink, marginBottom: 8 },
  error: { fontFamily: fonts.sans, color: colors.danger, fontSize: 14 },
  info: { fontFamily: fonts.sans, color: colors.muted, fontSize: 14 },
});
