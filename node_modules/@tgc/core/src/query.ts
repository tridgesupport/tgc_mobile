import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';

const DAY = 24 * 60 * 60 * 1000;
const CACHE_KEY = 'tgc_store_query_cache';

/** Every query sets its own staleTime; this default is a floor, not a license to skip it. */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, gcTime: DAY, retry: 1 } },
});

export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: CACHE_KEY, throttleTime: 1000 });
export const clearPersistedCache = () => AsyncStorage.removeItem(CACHE_KEY);
