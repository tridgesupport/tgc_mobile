import React from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';

export const colors = {
  cream: '#F7F3EE', sand: '#E8E0D5', ink: '#1C1814', gold: '#B8974A', muted: '#8C7E72', card: '#FCFAF7',
  danger: '#A63D2F', ok: '#4B7A4F', warn: '#B8741A',
};
export const fonts = { serif: 'CormorantGaramond_600SemiBold', sans: 'Jost_400Regular', sansMedium: 'Jost_500Medium' };

export function Title({ children, style }: { children: React.ReactNode; style?: object }) {
  return <Text style={[s.title, style]}>{children}</Text>;
}
export function Body({ children, muted, style, numberOfLines, testID }: { children: React.ReactNode; muted?: boolean; style?: object; numberOfLines?: number; testID?: string }) {
  return <Text testID={testID} numberOfLines={numberOfLines} style={[s.body, muted && { color: colors.muted }, style]}>{children}</Text>;
}

export function Button({ title, onPress, kind = 'primary', loading, disabled, style, testID }: {
  title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; loading?: boolean; disabled?: boolean; style?: ViewStyle; testID?: string;
}) {
  const bg = kind === 'primary' ? colors.ink : kind === 'danger' ? colors.danger : 'transparent';
  const fg = kind === 'ghost' ? colors.ink : '#fff';
  return (
    <Pressable
      testID={testID} accessibilityRole="button" onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, borderColor: kind === 'ghost' ? colors.sand : bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Input({ label, style, ...p }: TextInputProps & { label?: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.muted} {...p} style={[s.input, style]} />
    </View>
  );
}

export function Card({ children, onPress, style, testID }: { children: React.ReactNode; onPress?: () => void; style?: ViewStyle; testID?: string }) {
  const C: any = onPress ? Pressable : View;
  return <C testID={testID} onPress={onPress} style={[s.card, style]}>{children}</C>;
}

export function Badge({ text, tone = 'neutral' }: { text: string; tone?: 'neutral' | 'ok' | 'warn' | 'danger' }) {
  const c = tone === 'ok' ? colors.ok : tone === 'warn' ? colors.warn : tone === 'danger' ? colors.danger : colors.muted;
  return <Text style={[s.badge, { color: c, borderColor: c }]}>{text}</Text>;
}

export function Tile({ label, value, onPress, tone, testID }: { label: string; value: number | string; onPress?: () => void; tone?: 'warn' | 'danger'; testID?: string }) {
  return (
    <Card testID={testID} onPress={onPress} style={{ flexBasis: '47%', flexGrow: 1 }}>
      <Text style={[s.tileValue, tone === 'warn' && { color: colors.warn }, tone === 'danger' && { color: colors.danger }]}>{value}</Text>
      <Text style={s.tileLabel}>{label}</Text>
    </Card>
  );
}

export function Skeleton({ height = 72, count = 4 }: { height?: number; count?: number }) {
  return <View style={{ padding: 16, gap: 12 }}>{Array.from({ length: count }, (_, i) => <View key={i} style={[s.skel, { height }]} />)}</View>;
}

type EmptyAction = { label: string; onPress: () => void; testID?: string };

/** A quiet "nothing here" message, optionally with a next step so a new user is never stuck. */
export function EmptyState({ text, action, secondary }: { text: string; action?: EmptyAction; secondary?: EmptyAction }) {
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 12 }}>
      <Body muted style={{ textAlign: 'center' }}>{text}</Body>
      {action ? <Button title={action.label} onPress={action.onPress} testID={action.testID} style={{ alignSelf: 'stretch' }} /> : null}
      {secondary ? <Button title={secondary.label} kind="ghost" onPress={secondary.onPress} testID={secondary.testID} style={{ alignSelf: 'stretch' }} /> : null}
    </View>
  );
}

export function ErrorRetry({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 12 }}>
      <Body style={{ textAlign: 'center', color: colors.danger }}>{message || 'Something went wrong.'}</Body>
      <Button title="Try again" kind="ghost" onPress={onRetry} />
    </View>
  );
}

export function ProductImage({ uri, size = 56 }: { uri?: string | null; size?: number }) {
  return (
    <Image
      source={uri ? { uri } : undefined} cachePolicy="disk" contentFit="contain" transition={150}
      style={{ width: size, height: size, borderRadius: 6, backgroundColor: colors.sand }}
    />
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>;
}

export const formatINR = (n: number | string | null | undefined) =>
  n == null || n === '' || isNaN(Number(n)) ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 28, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 15, color: colors.ink },
  label: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.muted, marginBottom: 4 },
  input: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.sand, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10 },
  btn: { minHeight: 46, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnText: { fontFamily: fonts.sansMedium, fontSize: 15 },
  card: { backgroundColor: colors.card, borderRadius: 10, borderWidth: 1, borderColor: colors.sand, padding: 14 },
  badge: { fontFamily: fonts.sansMedium, fontSize: 11, borderWidth: 1, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start', overflow: 'hidden' },
  tileValue: { fontFamily: fonts.serif, fontSize: 34, color: colors.ink },
  tileLabel: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  skel: { backgroundColor: colors.sand, borderRadius: 10, opacity: 0.6 },
});
