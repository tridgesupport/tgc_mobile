// The signed-in vendor, kept so a call can be declined from its notification without asking the server first.
import * as SecureStore from 'expo-secure-store';

const KEY = 'tgc_call_vendor';

export const cacheCallVendor = (vendor: string | null) =>
  vendor ? SecureStore.setItemAsync(KEY, vendor) : SecureStore.deleteItemAsync(KEY);
export const readCallVendor = () => SecureStore.getItemAsync(KEY).catch(() => null);
