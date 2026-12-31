import React, { useEffect, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useInfiniteQuery, type QueryKey } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PAGE, onToast, setReadOnlyHandler, showToast, useMode } from '@tgc/core';
import { Body, Button, Card, EmptyState, ErrorRetry, ProductImage, Skeleton, colors, fonts } from './base';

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
    <TextInput
      ref={inputRef} testID={testID} value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.muted}
      autoCapitalize="none" autoCorrect={false} clearButtonMode="while-editing" style={s.search}
    />
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 8 }}>
      {options.map((o) => (
        <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.seg, value === o.value && s.segOn]}>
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
    <View style={{ marginBottom: 16 }}>
      <Text style={s.section}>{title}</Text>
      <Card>{children}</Card>
    </View>
  );
}

/** Bottom-sheet style modal. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: 16 + bottom }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={s.sheetTitle}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12}><Text style={{ fontFamily: fonts.sansMedium, color: colors.muted }}>Close</Text></Pressable>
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
  hint: { fontFamily: fonts.sans, fontSize: 11, color: colors.muted, textAlign: 'center', marginTop: 2 },
  banner: { backgroundColor: '#F3E7C9', paddingVertical: 6, paddingHorizontal: 12 },
  bannerText: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.ink },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 90, backgroundColor: colors.ink, borderRadius: 10, padding: 12 },
  toastText: { fontFamily: fonts.sans, color: '#fff', textAlign: 'center' },
  search: { fontFamily: fonts.sans, fontSize: 16, color: colors.ink, backgroundColor: '#fff', borderWidth: 1, borderColor: colors.sand, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 9, marginHorizontal: 16, marginTop: 12 },
  seg: { borderWidth: 1, borderColor: colors.sand, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: colors.card },
  segOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  segText: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.ink },
  fieldLabel: { fontFamily: fonts.sansMedium, fontSize: 12, color: colors.muted, marginBottom: 2 },
  section: { fontFamily: fonts.sansMedium, fontSize: 13, color: colors.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { maxHeight: '85%', backgroundColor: colors.cream, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16 },
  sheetTitle: { fontFamily: fonts.serif, fontSize: 22, color: colors.ink },
  pick: { borderWidth: 2, borderColor: 'transparent', borderRadius: 8 },
  pickMark: { position: 'absolute', right: 4, bottom: 4, color: '#fff', fontFamily: fonts.sansMedium, fontSize: 11, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 10, overflow: 'hidden' },
});
