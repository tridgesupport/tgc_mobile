import React, { useEffect, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, type SwitchProps, Text, TextInput, View, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PAGE, onToast, setReadOnlyHandler, showToast, useMode } from '@tgc/core';
import { Body, Button, Card, EmptyState, ErrorRetry, ProductImage, Skeleton, colors, fonts, radius } from './base';

/** Button for any write action: disabled with a hint while the backend is read-only. */
export function ActionButton(p: React.ComponentProps<typeof Button> & { allowReadOnly?: boolean }) {
  const { readOnly } = useMode();
  const locked = readOnly && !p.allowReadOnly;
  return (
    <View>
      <Button {...p} disabled={p.disabled || locked} />
      {locked ? <Text style={s.hint}>Read-only mode</Text> : null}
    </View>
  );
}

export function ReadOnlyBanner() {
  const { readOnly } = useMode();
  const top = useSafeAreaInsets().top;
  if (!readOnly) return null;
  return (
    <View style={[s.banner, { paddingTop: top + 6 }]}>
      <Text style={s.bannerText}>Read-only mode: you can look at everything, but changes are switched off.</Text>
    </View>
  );
}

/** Shows server messages (including the 423 read-only detail) for a few seconds. */
export function ToastHost() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    setReadOnlyHandler((m) => showToast(m));
    let t: ReturnType<typeof setTimeout>;
    const off = onToast((m) => { setMsg(m); clearTimeout(t); t = setTimeout(() => setMsg(null), 3500); });
    return () => { off(); setReadOnlyHandler(null); clearTimeout(t); };
  }, []);
  if (!msg) return null;
  return <View pointerEvents="none" style={s.toast}><Text style={s.toastText}>{msg}</Text></View>;
}

export function SearchBar({ value, onChangeText, placeholder = 'Search', inputRef, testID }: { value: string; onChangeText: (t: string) => void; placeholder?: string; inputRef?: React.RefObject<React.ComponentRef<typeof TextInput> | null>; testID?: string }) {
  return (
    <View style={s.search}>
      <Ionicons name="search-outline" size={20} color={colors.muted} />
      <TextInput
        ref={inputRef} testID={testID} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.muted}
        autoCapitalize="none" autoCorrect={false} returnKeyType="search" style={s.searchInput}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
          <Ionicons name="close" size={20} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 8 }}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="button" accessibilityState={{ selected: value === o.value }} style={[s.seg, value === o.value && s.segOn]}>
          <Text style={[s.segText, value === o.value && { color: '#fff' }]}>{o.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function Field({ label, value }: { label: string; value?: React.ReactNode }) {
  const empty = value === null || value === undefined || value === '';
  return (
    <View style={{ marginBottom: 10 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      {typeof value === 'string' || typeof value === 'number' || empty
        ? <Body>{empty ? '—' : String(value)}</Body> : value}
    </View>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 24 }}>
      <Text style={s.section}>{title}</Text>
      <Card>{children}</Card>
    </View>
  );
}

/** On/off switch in the app's own colours (Android otherwise uses the phone's accent, often blue). */
export function Toggle(p: SwitchProps) {
  return <Switch trackColor={{ true: colors.ink, false: '#CFC3B3' }} thumbColor={colors.card} ios_backgroundColor="#CFC3B3" {...p} />;
}

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Rows that belong together, on one surface with hairlines between them. */
export function Group({ title, children, style }: { title?: string; children: React.ReactNode; style?: ViewStyle }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={style}>
      {title ? <Text style={s.section}>{title}</Text> : null}
      <View style={s.group}>{rows.map((r, i) => <View key={i} style={i ? s.groupLine : undefined}>{r}</View>)}</View>
    </View>
  );
}

/** One line of a Group: what it is, an optional second line, and a figure or arrow on the right. */
export function ListRow({ icon, title, sub, value, tone, onPress, testID }: {
  icon?: IconName; title: string; sub?: string; value?: string | number; tone?: 'warn' | 'danger'; onPress?: () => void; testID?: string;
}) {
  const c = tone ? colors[tone] : colors.ink;
  return (
    <Pressable testID={testID} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={({ pressed }) => [s.listRow, pressed && { backgroundColor: colors.sand }]}>
      {icon ? <Ionicons name={icon} size={22} color={c} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={[s.rowTitle, tone === 'danger' && value === undefined && { color: c }]}>{title}</Text>
        {sub ? <Text style={s.rowSub}>{sub}</Text> : null}
      </View>
      {value !== undefined ? <Text style={[s.rowValue, { color: c }]}>{value}</Text> : null}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

/** The one figure that matters most on a home screen. */
export function LeadStat({ value, label, action, onPress, testID }: { value: number | string; label: string; action: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.lead, pressed && { backgroundColor: colors.inkSoft }]}>
      <Text style={s.leadValue}>{value}</Text>
      <Text style={s.leadLabel}>{label}</Text>
      <View style={s.leadAction}><Text style={s.leadActionText}>{action}</Text><Ionicons name="arrow-forward" size={18} color={colors.cream} /></View>
    </Pressable>
  );
}

/** Tab bar icon: outline at rest, filled under a short gold ribbon when it is the current tab. */
export const tabIcon = (name: string) => function TabIcon({ focused, color }: { focused: boolean; color: any }) {
  return (
    <View style={s.tabIcon}>
      <View style={[s.ribbon, focused && { backgroundColor: colors.gold }]} />
      <Ionicons name={(focused ? name : `${name}-outline`) as IconName} size={24} color={color} />
    </View>
  );
};
export const tabLook = {
  tabBarActiveTintColor: colors.ink, tabBarInactiveTintColor: colors.muted,
  tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.line, borderTopWidth: 1, elevation: 0 },
  tabBarLabelStyle: { fontFamily: fonts.sansMedium, fontSize: 12 },
  sceneStyle: { backgroundColor: colors.cream },
};
/** Header of every pushed screen. */
export const headerLook = {
  headerStyle: { backgroundColor: colors.cream }, headerShadowVisible: false, headerTintColor: colors.ink,
  headerTitleStyle: { fontFamily: fonts.sansMedium, fontSize: 18, color: colors.ink },
};

/** Bottom-sheet style modal. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: 16 + bottom }]}>
        <View style={s.grab} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={s.sheetTitle}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button"><Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.ink }}>Close</Text></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </View>
    </Modal>
  );
}

/** Grid of images the admin taps to include/exclude. `selected` holds image urls. */
export function ImagePickGrid({ urls, selected, onChange }: { urls: string[]; selected: string[]; onChange: (next: string[]) => void }) {
  const toggle = (u: string) => onChange(selected.includes(u) ? selected.filter((x) => x !== u) : [...selected, u]);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {urls.map((u) => {
        const on = selected.includes(u);
        return (
          <Pressable key={u} onPress={() => toggle(u)} style={[s.pick, on && { borderColor: colors.ok }]}>
            <ProductImage uri={u} size={88} />
            <Text style={[s.pickMark, { backgroundColor: on ? colors.ok : colors.muted }]}>{on ? `✓ ${selected.indexOf(u) + 1}` : '+'}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Generic paged list: FlashList + useInfiniteQuery with pull-to-refresh and infinite scroll. */
export function PagedList<T>({
  queryKey, fetchPage, getItems, getTotal, renderItem, keyExtractor, header, empty = 'Nothing here.', pageSize = PAGE, staleTime = 60_000, filter,
}: {
  queryKey: QueryKey; fetchPage: (offset: number) => Promise<any>; getItems: (page: any) => T[]; getTotal?: (page: any) => number;
  renderItem: (item: T) => React.ReactElement; keyExtractor: (item: T) => string; header?: React.ReactElement; empty?: string;
  pageSize?: number; staleTime?: number; filter?: (item: T) => boolean; // display only, paging counts every row
}) {
  const q = useInfiniteQuery({
    queryKey, staleTime, initialPageParam: 0,
    queryFn: ({ pageParam }) => fetchPage(pageParam as number),
    getNextPageParam: (last, all) => {
      const n = getItems(last).length;
      const total = getTotal?.(last);
      const loaded = all.reduce((a, p) => a + getItems(p).length, 0);
      if (total !== undefined) return loaded >= total ? undefined : loaded;
      return n < pageSize ? undefined : loaded;
    },
  });
  const all = q.data?.pages.flatMap(getItems) ?? [];
  const items = filter ? all.filter(filter) : all;
  if (q.isLoading) return <View style={{ flex: 1 }}>{header}<Skeleton /></View>;
  if (q.isError && !q.data) return <View style={{ flex: 1 }}>{header}<ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} /></View>;
  return (
    <FlashList
      data={items} keyExtractor={keyExtractor} ListHeaderComponent={header}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => { void q.refetch(); }} />}
      onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
      ListEmptyComponent={<EmptyState text={empty} />}
      ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
      renderItem={({ item }: { item: T }) => renderItem(item)}
    />
  );
}

const s = StyleSheet.create({
  hint: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 2 },
  banner: { backgroundColor: '#F3E7C9', paddingVertical: 6, paddingHorizontal: 12 },
  bannerText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.ink },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 90, backgroundColor: colors.ink, borderRadius: radius.control, paddingHorizontal: 16, paddingVertical: 14 },
  toastText: { fontFamily: fonts.sans, fontSize: 15, color: colors.cream, textAlign: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, backgroundColor: colors.card, borderWidth: 1, borderColor: '#CFC3B3', borderRadius: radius.control, paddingHorizontal: 16, marginHorizontal: 16, marginTop: 12 },
  searchInput: { flex: 1, fontFamily: fonts.sans, fontSize: 16, color: colors.ink, paddingVertical: 12 },
  seg: { minHeight: 40, justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingHorizontal: 16, backgroundColor: colors.card },
  segOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  segText: { fontFamily: fonts.sansMedium, fontSize: 14, color: colors.ink },
  fieldLabel: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginBottom: 2 },
  section: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink, marginBottom: 8 },
  group: { backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  groupLine: { borderTopWidth: 1, borderTopColor: colors.line },
  listRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  rowTitle: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.ink },
  rowSub: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.muted, marginTop: 2 },
  rowValue: { fontFamily: fonts.sansMedium, fontSize: 17, fontVariant: ['tabular-nums'] },
  lead: { backgroundColor: colors.ink, borderRadius: radius.card, padding: 20 },
  leadValue: { fontFamily: fonts.serif, fontSize: 64, lineHeight: 68, color: colors.cream, fontVariant: ['lining-nums'] },
  leadLabel: { fontFamily: fonts.sans, fontSize: 17, color: colors.cream },
  leadAction: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#4A4037' },
  leadActionText: { fontFamily: fonts.sansMedium, fontSize: 16, color: colors.cream },
  tabIcon: { alignItems: 'center', justifyContent: 'center' },
  ribbon: { position: 'absolute', top: -8, width: 24, height: 3, borderRadius: 2, backgroundColor: 'transparent' },
  grab: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: '#CFC3B3', marginBottom: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(28,24,20,0.45)' },
  sheet: { maxHeight: '85%', backgroundColor: colors.cream, borderTopLeftRadius: radius.sheet, borderTopRightRadius: radius.sheet, padding: 16, paddingTop: 10 },
  sheetTitle: { flex: 1, fontFamily: fonts.serif, fontSize: 24, color: colors.ink },
  pick: { borderWidth: 2, borderColor: 'transparent', borderRadius: 8 },
  pickMark: { position: 'absolute', right: 4, bottom: 4, color: '#fff', fontFamily: fonts.sansMedium, fontSize: 11, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10, overflow: 'hidden' },
});
