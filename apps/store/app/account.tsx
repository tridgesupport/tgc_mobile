import React, { useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import { Stack } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { storeApi } from '@tgc/core';
import { ActionButton, Input, Section } from '@tgc/ui';

export default function Account() {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const m = useMutation({
    mutationFn: () => storeApi.changePassword(cur, next),
    onSuccess: () => { setCur(''); setNext(''); Alert.alert('Password changed'); },
    onError: (e: Error) => Alert.alert('Could not change password', e.message),
  });
  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Account' }} />
      <Section title="Change password">
        <Input label="Current password" value={cur} onChangeText={setCur} secureTextEntry />
        <Input label="New password" value={next} onChangeText={setNext} secureTextEntry />
        <ActionButton title="Change password" loading={m.isPending} disabled={!cur || next.length < 8} onPress={() => m.mutate()} />
      </Section>
    </ScrollView>
  );
}
