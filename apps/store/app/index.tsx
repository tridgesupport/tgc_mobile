import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { colors } from '@tgc/ui';

export default function Index() {
  const { user } = useAuth();
  const vid = user && user.role !== 'admin' ? user.vendor_id : null;
  // A draft save already links the vendor to the account, so being linked doesn't mean registration is finished.
  const q = useQuery({
    queryKey: ['vendor-onboarding', vid],
    queryFn: () => storeApi.vendor(vid as string),
    enabled: !!vid,
    refetchOnMount: 'always',
  });
  if (!user) return <Redirect href="/login" />;
  if (user.role === 'admin') return <Redirect href="/(admin)" />;
  if (!user.vendor_id) return <Redirect href="/onboarding" />;
  // Offline queries pause rather than fetch, so this never blocks without a connection.
  if (q.fetchStatus === 'fetching') {
    return <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.cream }}><ActivityIndicator color={colors.ink} /></View>;
  }
  const v = q.data as any;
  if (v && !v.submitted_at && v.status !== 'active' && v.status !== 'approved') return <Redirect href="/onboarding" />;
  return <Redirect href="/(vendor)" />;
}
