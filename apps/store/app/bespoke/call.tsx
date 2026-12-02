// The screen a ringing notification opens. `rid` is this vendor's recipient id.
import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { storeApi, useAuth } from '@tgc/core';
import { CallScreen } from '@tgc/ui';

export default function BespokeCall() {
  const { callId, name, rid } = useLocalSearchParams<{ callId: string; name: string; rid: string }>();
  const vid = useAuth().user?.vendor_id;
  if (!vid) return null;
  return (
    <CallScreen key={callId} side="maker" callId={callId} name={name}
      poll={() => storeApi.bespokeMessages(vid, rid, true).then(r => r.call)}
      post={(action, id) => storeApi.bespokeCall(vid, rid, action, id)}
      onDone={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
  );
}
