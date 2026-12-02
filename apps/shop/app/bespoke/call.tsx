// The screen a ringing notification opens.
import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { CallScreen } from '@tgc/ui';
import { bespokeApi } from '../../src/api';
import { BespokeGate } from '../../src/Bespoke';

export default function BespokeCall() {
  const { callId, name, rid, recipient } = useLocalSearchParams<{ callId: string; name: string; rid: string; recipient: string }>();
  return (
    <BespokeGate>{() => (
      <CallScreen key={callId} side="customer" callId={callId} name={name}
        poll={() => bespokeApi.messages(rid, recipient, true).then(r => r.call)}
        post={(action, id) => bespokeApi.call(rid, recipient, action, id)}
        onDone={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    )}</BespokeGate>
  );
}
