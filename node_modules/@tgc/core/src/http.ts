import { STORE_API_URL } from './config';
import { getToken } from './storage';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null) { onUnauthorized = fn; }

const TIMEOUT_MS = 15000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let onReadOnly: ((msg: string) => void) | null = null;
export function setReadOnlyHandler(fn: ((msg: string) => void) | null) { onReadOnly = fn; }

interface Opts {
  method?: string; body?: unknown; form?: FormData; auth?: boolean;
  /** Raw text body (e.g. CSV) sent with its own content type. */
  raw?: { body: string; contentType: string };
  timeoutMs?: number;
}

async function once(path: string, o: Opts): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), o.timeoutMs ?? TIMEOUT_MS);
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (o.auth !== false) {
      const t = await getToken();
      if (t) headers.Authorization = `Bearer ${t}`;
    }
    if (o.raw) headers['Content-Type'] = o.raw.contentType;
    else if (o.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${STORE_API_URL}${path}`, {
      method: o.method ?? 'GET', headers, signal: ctrl.signal,
      body: o.raw?.body ?? o.form ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined),
    });
    const text = await res.text();
    let data: any = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!res.ok) {
      if (res.status === 401 && o.auth !== false) onUnauthorized?.();
      const detail = typeof data?.detail === 'string' ? data.detail : `Request failed (${res.status})`;
      if (res.status === 423) onReadOnly?.(detail);
      throw new ApiError(res.status, detail);
    }
    return data;
  } catch (e: any) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, e?.name === 'AbortError' ? 'The server took too long to respond.' : 'No connection to the server.');
  } finally {
    clearTimeout(timer);
  }
}

/** GETs retry twice with backoff on network errors / 5xx; writes never retry. */
export async function request<T = any>(path: string, o: Opts = {}): Promise<T> {
  const isGet = (o.method ?? 'GET') === 'GET';
  for (let attempt = 0; ; attempt++) {
    try {
      return await once(path, o);
    } catch (e) {
      const retry = isGet && attempt < 2 && e instanceof ApiError && (e.status === 0 || e.status >= 500);
      if (!retry) throw e;
      await sleep(400 * 2 ** attempt);
    }
  }
}
