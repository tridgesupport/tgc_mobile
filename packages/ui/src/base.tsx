import React, { useState } from 'react';
import {
  ActivityIndicator, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';

export const colors = {
  cream: '#F7F3EE', sand: '#E8E0D5', line: '#E4DBCF', ink: '#1C1814', inkSoft: '#3B332B', card: '#FFFDFA',
  // gold is for marks and lines; words in gold use goldInk, which is dark enough to read on cream.
  gold: '#B8974A', goldInk: '#7A5E24', muted: '#6E6256',
  danger: '#A63D2F', ok: '#3F6B43', warn: '#8F5710',
};
/** Controls, cards and pictures, sheets. An inner corner is its card's radius minus the padding. */
export const radius = { control: 12, card: 16, sheet: 24 };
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
  const off = disabled && !loading;
  const fg = off ? colors.muted : kind === 'ghost' ? colors.ink : colors.card;
  return (
    <Pressable
      testID={testID} accessibilityRole="button" accessibilityState={{ disabled: !!disabled || !!loading, busy: !!loading }} onPress={onPress} disabled={disabled || loading}
      style={({ pressed }) => [s.btn, {
        backgroundColor: off ? (kind === 'ghost' ? 'transparent' : colors.sand) : pressed ? (kind === 'primary' ? colors.inkSoft : kind === 'ghost' ? colors.sand : bg) : bg,
        borderColor: kind === 'ghost' ? '#CFC3B3' : 'transparent', transform: [{ scale: pressed ? 0.985 : 1 }],
      }, style]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}

export function Input({ label, style, onFocus, onBlur, ...p }: TextInputProps & { label?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.muted} {...p} onFocus={e => { setFocused(true); onFocus?.(e); }} onBlur={e => { setFocused(false); onBlur?.(e); }}
        style={[s.input, focused && { borderColor: colors.ink }, style]} />
    </View>
  );
}

export function Card({ children, onPress, style, testID }: { children: React.ReactNode; onPress?: () => void; style?: ViewStyle; testID?: string }) {
  const C: any = onPress ? Pressable : View;
  const look = onPress ? ({ pressed }: { pressed: boolean }) => [s.card, pressed && { backgroundColor: colors.sand }, style] : [s.card, style];
  return <C testID={testID} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} style={look}>{children}</C>;
}

export function Badge({ text, tone = 'neutral' }: { text: string; tone?: 'neutral' | 'ok' | 'warn' | 'danger' }) {
  const c = tone === 'ok' ? colors.ok : tone === 'warn' ? colors.warn : tone === 'danger' ? colors.danger : colors.muted;
  return <View style={s.badge}><View style={[s.badgeDot, { backgroundColor: c }]} /><Text style={[s.badgeText, { color: c }]}>{text}</Text></View>;
}

export function Tile({ label, value, onPress, tone, testID }: { label: string; value: number | string; onPress?: () => void; tone?: 'warn' | 'danger'; testID?: string }) {
  return (
    <Card testID={testID} onPress={onPress} style={{ flexBasis: '47%', flexGrow: 1 }}>
      <Text style={[s.tileValue, tone === 'warn' && { color: colors.warn }, tone === 'danger' && { color: colors.danger }]}>{value}</Text>
      <Text style={s.tileLabel}>{label}</Text>
    </Card>
  );
}

/** `flush` when the screen around it already has side padding. */
export function Skeleton({ height = 72, count = 4, flush }: { height?: number; count?: number; flush?: boolean }) {
  return <View style={{ paddingVertical: 16, paddingHorizontal: flush ? 0 : 16, gap: 12 }}>{Array.from({ length: count }, (_, i) => <View key={i} style={[s.skel, { height }]} />)}</View>;
}

type EmptyAction = { label: string; onPress: () => void; testID?: string };

/** A quiet "nothing here" message, optionally with a next step so a new user is never stuck. */
export function EmptyState({ title, text, action, secondary }: { title?: string; text: string; action?: EmptyAction; secondary?: EmptyAction }) {
  return (
    <View style={{ paddingHorizontal: 24, paddingVertical: 40, alignItems: 'center', gap: 12 }}>
      {title ? <Text style={s.emptyTitle}>{title}</Text> : null}
      <Body muted style={{ textAlign: 'center', marginBottom: action ? 8 : 0 }}>{text}</Body>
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
      source={uri ? { uri } : undefined} cachePolicy="disk" contentFit="cover" transition={150}
      style={{ width: size, height: size, borderRadius: size > 64 ? radius.control : 8, backgroundColor: colors.sand }}
    />
  );
}

export function Row({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>;
}

export const formatINR = (n: number | string | null | undefined) =>
  n == null || n === '' || isNaN(Number(n)) ? '—' : `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

const s = StyleSheet.create({
  title: { fontFamily: fonts.serif, fontSize: 32, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 23, color: colors.ink },
  label: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink, marginBottom: 6 },
  input: { minHeight: 52, fontFamily: fonts.sans, fontSize: 16, color: colors.ink, backgroundColor: colors.card, borderWidth: 1, borderColor: '#CFC3B3', borderRadius: radius.control, paddingHorizontal: 16, paddingVertical: 12 },
  btn: { minHeight: 52, borderRadius: radius.control, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  btnText: { fontFamily: fonts.sansMedium, fontSize: 16, textAlign: 'center' },
  card: { backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, padding: 16 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontFamily: fonts.sansMedium, fontSize: 13 },
  tileValue: { fontFamily: fonts.serif, fontSize: 36, color: colors.ink, fontVariant: ['lining-nums', 'tabular-nums'] },
  tileLabel: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 26, color: colors.ink, textAlign: 'center' },
  skel: { backgroundColor: colors.sand, borderRadius: radius.card, opacity: 0.6 },
});
