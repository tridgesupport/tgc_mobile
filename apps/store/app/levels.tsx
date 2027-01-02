import React, { useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { Stack } from 'expo-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { ActionButton, Badge, Body, Button, Card, EmptyState, Row, Title, colors, fonts, Toggle } from '@tgc/ui';

export default function Levels() {
  const qc = useQueryClient();
  const [changes, setChanges] = useState<any[] | null>(null);
  const [sel, setSel] = useState<string[]>([]);
  const [manual, setManual] = useState(false);
  const preview = useMutation({
    mutationFn: () => storeApi.reclassify({ dry_run: true }),
    onSuccess: (r: any) => { setChanges(r.changes || []); setSel((r.changes || []).filter((c: any) => c.sure && c.source !== 'manual').map((c: any) => c.id)); },
    onError: (e: Error) => Alert.alert('Could not preview', e.message),
  });
  const apply = useMutation({
    mutationFn: () => storeApi.taxonomyApply(sel),
    onSuccess: (r: any) => { Alert.alert('Done', `${r?.done ?? sel.length} products re-levelled`); setChanges(null); qc.invalidateQueries({ queryKey: ['pending'] }); },
    onError: (e: Error) => Alert.alert('Could not apply', e.message),
  });
  const all = useMutation({
    mutationFn: () => storeApi.reclassify({ include_manual: manual }),
    onSuccess: () => { Alert.alert('Done', 'Auto levels re-run.'); qc.invalidateQueries({ queryKey: ['pending'] }); },
    onError: (e: Error) => Alert.alert('Could not run', e.message),
  });
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const header = (
    <View style={{ padding: 16 }}>
      <Stack.Screen options={{ title: 'Level changes' }} />
      <Title style={{ fontSize: 22 }}>Level changes</Title>
      <Body muted style={{ marginVertical: 6 }}>Preview which products would get different levels, tick the ones to change, then apply.</Body>
      <Button title="Preview changes" loading={preview.isPending} onPress={() => preview.mutate()} />
      <Card style={{ marginTop: 12 }}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ flex: 1 }}>Include manually-set levels</Body><Toggle value={manual} onValueChange={setManual} /></Row>
        <ActionButton title="Auto level everything" kind="ghost" loading={all.isPending}
          onPress={() => Alert.alert('Re-run auto levels?', manual ? 'Manual levels will be overwritten.' : 'Manual levels are kept.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Run', onPress: () => all.mutate() }])} />
      </Card>
      {changes && <Body style={{ marginTop: 12 }}>{changes.length} products would change · {sel.length} ticked</Body>}
      {changes && changes.length > 0 && <ActionButton title={`Apply to ${sel.length} ticked`} disabled={!sel.length} loading={apply.isPending} onPress={() => apply.mutate()} />}
    </View>
  );
  return (
    <FlatList
      data={changes ?? []} keyExtractor={(c) => c.id} ListHeaderComponent={header} initialNumToRender={12}
      ListEmptyComponent={changes ? <EmptyState text="No changes." /> : undefined}
      renderItem={({ item }) => {
        const on = sel.includes(item.id);
        return (
          <Pressable onPress={() => toggle(item.id)}>
            <Card style={{ marginHorizontal: 16, marginBottom: 8, borderColor: on ? colors.ok : colors.sand, borderWidth: on ? 2 : 1 }}>
              <Body style={{ fontFamily: fonts.sansMedium }} numberOfLines={2}>{on ? '✓ ' : '○ '}{item.title}</Body>
              <Body muted>{(item.current_levels || []).join(' › ') || '(none)'}</Body>
              <Body>→ {(item.new_levels || []).join(' › ') || '(no suggestion)'}</Body>
              <Row style={{ gap: 4, flexWrap: 'wrap' }}>
                <Badge text={item.source} />
                {item.sure ? <Badge text="Sure" tone="ok" /> : <Badge text="Unsure" tone="warn" />}
                {!item.current_known ? <Badge text="Unknown current levels" tone="warn" /> : null}
              </Row>
            </Card>
          </Pressable>
        );
      }}
    />
  );
}
