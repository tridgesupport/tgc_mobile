import { ActivityIndicator, View } from 'react-native';
import { Redirect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { storeApi, useAuth } from '@tgc/core';
import { Body, Button, Title, colors } from '@tgc/ui';

function Waiting({ vendorId }: { vendorId: string }) {
  const { logout } = useAuth();
  const q = useQuery({ queryKey: ['vendor-gate', vendorId], queryFn: () => storeApi.vendor(vendorId), refetchInterval: 60000 });
  if (q.isLoading) return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator /></View>;
  const status = (q.data as any)?.status;
  if (!q.isError && status && status !== 'pending') return <Redirect href="/(vendor)" />;
  if (q.isError) return <Redirect href="/(vendor)" />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.cream, justifyContent: 'center', padding: 24 }}>
      <Title>Waiting for approval</Title>
      <Body muted style={{ marginVertical: 12 }}>Your registration is with our team. We will set you live once it is reviewed. This page updates by itself.</Body>
      <Button title="Check again" onPress={() => q.refetch()} />
      <View style={{ height: 8 }} />
      <Button title="Sign out" kind="ghost" onPress={logout} />
    </View>
  );
}

export default function Index() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/login" />;
  if (user.role === 'admin') return <Redirect href="/(admin)" />;
  if (!user.vendor_id) return <Redirect href="/onboarding" />;
  return <Waiting vendorId={user.vendor_id} />;
}
