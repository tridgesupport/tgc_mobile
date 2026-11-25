import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { useMutation } from '@tanstack/react-query';
import { colors, fonts, Button, formatINR } from '@tgc/ui';
import { api, BASE } from './api';

type Item = { id: string; title: string; brand: string; price: number | null; image: string };
type Ideas = { chosen: Item; ideas: Item[] };
type Baskets = { baskets: { id: string; label: string; sizes: { label: string; price: number }[] }[] };
type Job = { status: string; url?: string; caption?: string; problem?: string };

const photo = (p: string) => (p.startsWith('http') ? p : `${BASE}/api/find/${p}`);

// "Build a hamper around it": ideas to tick -> a basket -> the AI (Muse) picture, polled until ready.
export function HamperPicture({ query, productId }: { query: string; productId: string }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [problem, setProblem] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const ideas = useMutation({ mutationFn: () => api<Ideas>('/api/find/ideas', { body: { query, product_id: productId, shown: [] } }) });

  const poll = (id: string, tries = 0) => {
    timer.current = setTimeout(async () => {
      try {
        const j = await api<Job>(`/api/find/jobs/${id}`);
        if (j.status === 'done' || j.problem) { setJob(j); return; }
        if (tries > 60) { setProblem('This is taking longer than usual. Please try again.'); setJob(null); return; }
        poll(id, tries + 1);
      } catch (e) { setProblem((e as Error).message); setJob(null); }
    }, 3000);
  };

  const paint = useMutation({
    mutationFn: async () => {
      const ids = [productId, ...picked];
      const b = await api<Baskets>('/api/find/baskets', { body: { product_ids: ids, request: query } });
      const basket = b.baskets?.[0];
      if (!basket) throw new Error('No basket fits these gifts. Try fewer pieces.');
      const { job_id } = await api<{ job_id: string }>('/api/find/picture', { body: { product_ids: ids, basket_id: basket.id, size_label: basket.sizes?.[0]?.label ?? '', request: query } });
      return job_id;
    },
    onMutate: () => { setProblem(''); setJob({ status: 'running' }); },
    onSuccess: id => poll(id),
    onError: e => { setProblem((e as Error).message); setJob(null); },
  });

  const toggle = (id: string) => setPicked(p => (p.includes(id) ? p.filter(x => x !== id) : [...p, id]));
  const painting = paint.isPending || job?.status === 'running';

  if (!ideas.data) {
    return <View>
      <Button title="Build a hamper around this" onPress={() => ideas.mutate()} style={{ marginTop: 10 }} />
      {ideas.error ? <Text style={s.err}>{(ideas.error as Error).message}</Text> : null}
    </View>;
  }
  if (ideas.isPending) return <ActivityIndicator color={colors.gold} style={{ marginTop: 12 }} />;

  return (
    <View style={s.box}>
      <Text style={s.h}>Add to your hamper</Text>
      <Text style={s.muted}>Pick 1 or 2 pieces to go with it.</Text>
      {ideas.data!.ideas.map(i => (
        <Pressable key={i.id} onPress={() => toggle(i.id)} style={[s.row, picked.includes(i.id) && s.rowOn]} testID={`idea-${i.id}`}>
          <Image source={{ uri: photo(i.image) }} style={s.thumb} contentFit="cover" />
          <View style={{ flex: 1 }}>
            <Text style={s.name} numberOfLines={2}>{i.title}</Text>
            <Text style={s.muted}>{i.brand} · {i.price ? formatINR(i.price) : 'Price on request'}</Text>
          </View>
          <Text style={s.tick}>{picked.includes(i.id) ? '✓' : '+'}</Text>
        </Pressable>
      ))}
      <Button title={painting ? 'Arranging your hamper…' : 'See how it may look'} disabled={painting || picked.length < 1 || picked.length > 2} onPress={() => paint.mutate()} style={{ marginTop: 10 }} />
      {painting ? <View style={{ alignItems: 'center', marginTop: 12 }}><ActivityIndicator color={colors.gold} /><Text style={s.muted}>Our AI is painting your hamper — about a minute.</Text></View> : null}
      {problem || job?.problem ? <Text style={s.err}>{problem || job?.problem}</Text> : null}
      {job?.status === 'done' && job.url ? (
        <View style={{ marginTop: 12 }}>
          <Image source={{ uri: `${BASE}/api/find/${job.url}` }} style={s.pic} contentFit="cover" testID="hamper-image" />
          {job.caption ? <Text style={s.muted}>{job.caption}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: { marginTop: 12, padding: 12, borderWidth: 1, borderColor: colors.sand, borderRadius: 4, backgroundColor: colors.card },
  h: { fontFamily: fonts.serif, fontSize: 20, color: colors.ink, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 6, borderRadius: 4, borderWidth: 1, borderColor: 'transparent' },
  rowOn: { borderColor: colors.gold, backgroundColor: colors.sand },
  thumb: { width: 52, height: 64, borderRadius: 3, backgroundColor: colors.sand },
  name: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
  muted: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 4 },
  tick: { fontFamily: fonts.sansMedium, fontSize: 20, color: colors.ink, paddingHorizontal: 8 },
  err: { fontFamily: fonts.sans, color: '#b00020', marginTop: 8 },
  pic: { width: '100%', aspectRatio: 1, borderRadius: 4, backgroundColor: colors.sand },
});
