import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, EmptyState } from '@tgc/ui';
import { PAD } from '../ui';

export function SignInPrompt({ text }: { text: string }) {
  return (
    <View style={{ padding: PAD }}>
      <EmptyState text={text} />
      <Button title="Sign in or create account" onPress={() => router.push('/login')} />
    </View>
  );
}
