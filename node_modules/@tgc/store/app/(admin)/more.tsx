import React from 'react';
import { Alert, RefreshControl, ScrollView, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { Body, Button, Card, EmptyState, ErrorRetry, Row, Skeleton, Title } from '@tgc/ui';

export default function More() {
  const { user, logout } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['hamper-ideas'], queryFn: () => storeApi.hamperIdeas('draft'), staleTime: 30_000 });
  const decide = useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: 'approved' | 'rejected' }) => storeApi.hamperDecision(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['hamper-ideas'] }),
    onError: (e: Error) => Alert.alert('Could not save decision', e.message),
  });
  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 10 }}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => { void q.refetch(); }} />}
    >
      <Title style={{ fontSize: 22 }}>Hamper ideas</Title>
      {q.isLoading && <Skeleton count={2} />}
      {q.isError && !q.data && <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />}
      {q.data && q.data.ideas.length === 0 && <EmptyState text="No draft ideas." />}
      {q.data?.ideas.map((i: any) => (
        <Card key={i.id}>
          <Body style={{ fontWeight: '600' }}>{i.title || i.name || `Idea ${i.id}`}</Body>
          {i.description || i.rationale ? <Body muted numberOfLines={4}>{i.description || i.rationale}</Body> : null}
          <Row style={{ marginTop: 10 }}>
            <Button title="Approve" style={{ flex: 1 }} disabled={decide.isPending} onPress={() => decide.mutate({ id: i.id, status: 'approved' })} />
            <Button title="Reject" kind="ghost" style={{ flex: 1 }} disabled={decide.isPending} onPress={() => decide.mutate({ id: i.id, status: 'rejected' })} />
          </Row>
        </Card>
      ))}
      <View style={{ marginTop: 24 }}>
        <Body muted>{user?.email}</Body>
        <Button title="Log out" kind="ghost" onPress={() => logout()} style={{ marginTop: 8 }} />
      </View>
    </ScrollView>
  );
}
