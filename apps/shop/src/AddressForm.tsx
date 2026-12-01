import React, { useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { colors, fonts, Input } from '@tgc/ui';
import { deliveryApi } from './api';
import type { AddressDraft } from './address';

export type PincodeStatus = 'idle' | 'checking' | 'ok' | 'unserviceable' | 'error';

/** Whether we deliver to this pincode. A good answer also fills the area and map point if they are empty. */
export function usePincode(value: AddressDraft, onChange: (next: AddressDraft) => void) {
  const pin = value.pincode ?? '';
  const valid = /^\d{6}$/.test(pin);
  const q = useQuery({ queryKey: ['pincode', pin], queryFn: () => deliveryApi.pincode(pin), enabled: valid, retry: 1, staleTime: 5 * 60_000 });
  const status: PincodeStatus = !valid ? 'idle' : q.data ? (q.data.serviceable ? 'ok' : 'unserviceable') : q.isError && !q.isFetching ? 'error' : 'checking';
  const latest = useRef({ value, onChange });
  latest.current = { value, onChange };
  useEffect(() => {
    const d = q.data;
    if (!valid || !d?.serviceable) return;
    const cur = latest.current.value;
    const next = { ...cur, area: cur.area?.trim() ? cur.area : d.area, lat: cur.lat ?? d.lat, lng: cur.lng ?? d.lng };
    if (next.area !== cur.area || next.lat !== cur.lat || next.lng !== cur.lng) latest.current.onChange(next);
  }, [q.data, valid, value.pincode, value.lat]);
  return { status, retry: () => { void q.refetch(); } };
}

export function Chip({ label, on, onPress, testID }: { label: string; on: boolean; onPress: () => void; testID?: string }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, on && s.chipOn]} testID={testID} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <Text style={[s.chipText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
}

type Props = {
  value: AddressDraft; onChange: (next: AddressDraft) => void; pin: ReturnType<typeof usePincode>;
  /** Shown as the recipient until the buyer types another. */
  defaultName?: string; defaultPhone?: string;
};

export function AddressForm({ value, onChange, pin, defaultName = '', defaultPhone = '' }: Props) {
  const set = (patch: AddressDraft) => onChange({ ...value, ...patch });
  const field = (k: 'flat' | 'wing' | 'building' | 'landmark' | 'road' | 'area' | 'accessNotes', label: string, max: number) => (
    <Input label={label} value={value[k] ?? ''} maxLength={max} onChangeText={v => set({ [k]: v })} testID={`a-${k}`} />
  );
  return (
    <View>
      <Input label="Recipient name *" value={value.recipientName ?? defaultName} maxLength={120} onChangeText={v => set({ recipientName: v })} testID="a-name" />
      <Input label="Mobile *" value={value.phone ?? defaultPhone} maxLength={20} keyboardType="phone-pad" onChangeText={v => set({ phone: v })} testID="a-phone" />
      <Input label="Alternate mobile" value={value.altPhone ?? ''} maxLength={20} keyboardType="phone-pad" onChangeText={v => set({ altPhone: v })} testID="a-altPhone" />
      {field('flat', 'Flat / house no. *', 60)}
      {field('wing', 'Wing / tower', 40)}
      {field('building', 'Building / society *', 160)}
      {field('landmark', 'Landmark *', 160)}
      {field('road', 'Road / street', 160)}
      <Input label="Pincode *" value={value.pincode ?? ''} maxLength={6} keyboardType="number-pad" testID="a-pin"
        onChangeText={v => set({ pincode: v.replace(/\D/g, ''), lat: undefined, lng: undefined })} />
      {pin.status === 'checking' ? <Text style={s.note}>Checking pincode...</Text> : null}
      {pin.status === 'ok' ? <Text style={[s.note, { color: colors.ok }]} testID="pin-ok">We deliver here.</Text> : null}
      {pin.status === 'unserviceable' ? <Text style={s.bad}>Sorry, we don't deliver to this pincode yet. We cover Mumbai, Thane, Navi Mumbai and Mira Road.</Text> : null}
      {pin.status === 'error' ? <Pressable onPress={pin.retry}><Text style={s.bad}>Couldn't check the pincode. Tap to try again.</Text></Pressable> : null}
      {field('area', 'Area *', 120)}
      <View style={s.chips}>
        {(['home', 'office'] as const).map(k => <Chip key={k} label={k === 'home' ? 'Home' : 'Office'} on={(value.kind ?? 'home') === k} onPress={() => set({ kind: k })} />)}
      </View>
      {field('accessNotes', 'Access notes (gate code, best time to call)', 300)}
    </View>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: colors.sand, backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.sans, fontSize: 13, color: colors.ink },
  note: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginBottom: 12 },
  bad: { fontFamily: fonts.sans, fontSize: 13, color: colors.danger, marginBottom: 12 },
});
