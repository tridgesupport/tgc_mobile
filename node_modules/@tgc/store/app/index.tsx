import { Redirect } from 'expo-router';
import { useAuth } from '@tgc/core';

export default function Index() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/login" />;
  return <Redirect href={user.role === 'admin' ? '/(admin)' : '/(vendor)'} />;
}
