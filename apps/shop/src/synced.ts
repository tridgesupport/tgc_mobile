import { useCallback, useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';
import { useQuery, useQueryClient, QueryKey } from '@tanstack/react-query';

/**
 * A list kept on the server. Changes show at once, are sent one at a time in order,
 * and the server's answer replaces the guess when nothing else is waiting.
 * A failed change reloads the list.
 */
export function useSynced<T>(key: QueryKey, fetcher: () => Promise<T>, enabled: boolean) {
  const client = useQueryClient();
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const query = useQuery({ queryKey: key, queryFn: fetcher, enabled, staleTime: 15_000 });
  const id = JSON.stringify(key);

  const run = useCallback((send: () => Promise<T>, guess?: (d: T) => T, quiet = false) => {
    const k: QueryKey = JSON.parse(id);
    pending.current++;
    client.cancelQueries({ queryKey: k });
    if (guess) client.setQueryData<T>(k, d => d && guess(d));
    const job = queue.current.then(send).then(
      res => { if (--pending.current === 0) client.setQueryData<T>(k, res); return true; },
      (e: Error) => {
        pending.current--;
        client.invalidateQueries({ queryKey: k });
        if (!quiet) Alert.alert("Couldn't save that", e.message);
        return false;
      },
    );
    queue.current = job;
    return job;
  }, [client, id]);

  // Picks up changes made elsewhere (the website). Skipped while our own changes are being sent.
  const { refetch } = query;
  const refresh = useCallback(() => { if (enabled && pending.current === 0) refetch({ cancelRefetch: false }); }, [enabled, refetch]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', s => { if (s === 'active') refresh(); });
    return () => sub.remove();
  }, [refresh]);

  return { data: enabled ? query.data : undefined, loading: enabled && query.isPending && !query.isError, error: enabled && !query.data ? query.error : null, refresh, run };
}
