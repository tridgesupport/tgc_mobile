import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { ApiError } from './http';
import { storeApi } from './storeApi';
import { queryClient } from './query';
import type { ProductPatch } from './types';

const KEY = 'tgc_store_pending_edits';
export interface PendingEdit { vendorId: string; productId: string; patch: ProductPatch; at: number }

let listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export async function pendingEdits(): Promise<PendingEdit[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as PendingEdit[]) : [];
}
async function save(list: PendingEdit[]) {
  await AsyncStorage.setItem(KEY, JSON.stringify(list));
  notify();
}

/** Save a product edit: sends now when online, otherwise queues it and returns 'queued'. */
export async function savePatch(vendorId: string, productId: string, patch: ProductPatch): Promise<'sent' | 'queued'> {
  try {
    await storeApi.patchProduct(vendorId, productId, patch);
    queryClient.invalidateQueries({ queryKey: ['catalogue'] });
    queryClient.invalidateQueries({ queryKey: ['vendor-summary'] });
    return 'sent';
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) {
      const list = await pendingEdits();
      const i = list.findIndex((p) => p.productId === productId);
      if (i >= 0) list[i] = { ...list[i], patch: { ...list[i].patch, ...patch }, at: Date.now() };
      else list.push({ vendorId, productId, patch, at: Date.now() });
      await save(list);
      return 'queued';
    }
    throw e;
  }
}

let flushing = false;
/** Replay queued edits in order. Edits the server rejects (4xx) are dropped; network failures stay queued. */
export async function flushPending() {
  if (flushing) return;
  flushing = true;
  try {
    const rest: PendingEdit[] = [];
    for (const e of await pendingEdits()) {
      try {
        await storeApi.patchProduct(e.vendorId, e.productId, e.patch);
      } catch (err) {
        if (err instanceof ApiError && err.status === 0) rest.push(e);
      }
    }
    await save(rest);
    queryClient.invalidateQueries({ queryKey: ['catalogue'] });
    queryClient.invalidateQueries({ queryKey: ['vendor-summary'] });
  } finally {
    flushing = false;
  }
}

export function startOfflineSync() {
  void flushPending();
  return NetInfo.addEventListener((s) => { if (s.isConnected && s.isInternetReachable !== false) void flushPending(); });
}

/** IDs of products with an edit waiting to sync. */
export function usePendingIds(): Set<string> {
  const [ids, setIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    const load = () => { void pendingEdits().then((l) => setIds(new Set(l.map((p) => p.productId)))); };
    load();
    listeners.add(load);
    return () => { listeners.delete(load); };
  }, []);
  return ids;
}
