import React from 'react';
import { ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Button, EmptyState, ErrorRetry, Skeleton } from '@tgc/ui';
import { HamperCard, useHampers } from '../src/AiHampers';
import { PAD } from '../src/ui';
import { useAuth } from '../src/session';

export default function YourHampers() {
  const { user } = useAuth();
  const list = useHampers(all => all.some(h => h.status === 'generating'));
  return (
    <ScrollView contentContainerStyle={{ padding: PAD, paddingBottom: 40 }}>
      {!user ? <Button title="Sign in to see your hampers" onPress={() => router.push('/login')} />
        : list.data ? (list.data.length ? list.data.map(h => <HamperCard key={h.id} h={h} />)
          : <EmptyState text="No hampers yet. Use Find a gift and we will design three for you." />)
        : list.error ? <ErrorRetry message={(list.error as Error).message} onRetry={() => list.refetch()} />
        : <Skeleton height={220} count={2} />}
    </ScrollView>
  );
}
