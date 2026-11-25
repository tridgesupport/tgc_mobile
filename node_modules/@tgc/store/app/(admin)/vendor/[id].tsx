import React from 'react';
import { ScrollView } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { Body, Card, ErrorRetry, Skeleton } from '@tgc/ui';

// Only show readable, non-secret-looking fields; the backend already strips credentials.
const FIELDS: [string, string][] = [
  ['contact_name', 'Contact'], ['contact_email', 'Email'], ['contact_phone', 'Phone'], ['status', 'Status'],
  ['pan', 'PAN'], ['gst', 'GST'], ['billing_address', 'Billing address'], ['bank_name', 'Bank'],
];

export default function VendorDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['vendor-details', id], queryFn: () => storeApi.vendorDetails(id), staleTime: 60_000 });
  if (q.isLoading) return <Skeleton count={3} />;
  if (q.isError && !q.data) return <ErrorRetry message={(q.error as Error).message} onRetry={() => q.refetch()} />;
  const v = q.data;
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 10 }}>
      <Stack.Screen options={{ title: v.brand_name || 'Vendor' }} />
      <Card>
        {FIELDS.filter(([k]) => v[k]).map(([k, label]) => (
          <Body key={k} style={{ marginBottom: 6 }}>
            <Body muted>{label}: </Body>{typeof v[k] === 'object' ? Object.values(v[k]).filter(Boolean).join(', ') : String(v[k])}
          </Body>
        ))}
      </Card>
    </ScrollView>
  );
}
