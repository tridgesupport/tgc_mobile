// Imported by index.js so it also runs when a push wakes a closed app, where no screen is loaded.
import { storeApi } from '@tgc/core';
import { setupCallPush } from '@tgc/ui';
import { readCallVendor } from './callVendor';

setupCallPush({
  canRing: async () => !!(await readCallVendor()),
  decline: async d => {
    const vendor = (await readCallVendor()) ?? (await storeApi.me()).vendor_id;
    if (vendor) await storeApi.bespokeCall(vendor, d.recipientId, 'decline', d.callId);
  },
});
