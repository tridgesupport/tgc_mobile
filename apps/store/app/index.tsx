import { Redirect } from 'expo-router';
import { useAuth } from '@tgc/core';

export default function Index() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/login" />;
  if (user.role === 'admin') return <Redirect href="/(admin)" />;
  if (!user.vendor_id) return <Redirect href="/onboarding" />;
  return <Redirect href="/(vendor)" />;
}
