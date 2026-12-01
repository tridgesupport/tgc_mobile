// Imported by index.js so it also runs when a push wakes a closed app, where no screen is loaded.
import { setupCallPush } from '@tgc/ui';
import { bespokeApi, loadToken } from './api';

setupCallPush({
  canRing: async () => !!(await loadToken()),
  decline: async d => {
    await loadToken();
    await bespokeApi.call(d.rid, d.recipientId, 'decline', d.callId);
  },
});
