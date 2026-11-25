import * as SecureStore from 'expo-secure-store';
import * as mock from './mock/api';

export const BASE = (process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3100').replace(/\/$/, '');
const TOKEN_KEY = 'tgc_shop_token';

let token: string | null = null;
export const getToken = () => token;
export async function loadToken() { token = await SecureStore.getItemAsync(TOKEN_KEY); return token; }
export async function setToken(t: string | null) {
  token = t;
  if (t) await SecureStore.setItemAsync(TOKEN_KEY, t); else await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch { throw new ApiError("Can't reach the server. Check your connection.", 0); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError((data && typeof data.error === 'string' && data.error) || 'Something went wrong.', res.status);
  return data as T;
}

/** Web image URLs are relative (/api/image?url=...): point them at the site. */
export const img = (u?: string | null) => (!u ? null : u.startsWith('/') ? BASE + u : u);

export const LIVE = process.env.EXPO_PUBLIC_SHOP_API === 'live';

export type Asset = { url: string; type: 'image' | 'video' };
export type Card = { id?: string; slug: string; name: string; brand: string; price: number | null; priceVisible: boolean; soldOut: boolean; image: Asset | null; path: string; isHamper: boolean };
export type Variant = { id: string; shopifyVariantId: string; title?: string; price?: number; availableForSale: boolean; quantityAvailable: number };
export type Product = { id?: string; enquireOnly?: boolean; name: string; slug: string; brand: string; description: string; price?: number; priceVisible: boolean; soldOut: boolean; minOrderQty: number; assets: Asset[]; variants: Variant[]; hamperItems?: { title: string; price: number }[]; related?: Card[] };
export type TreeNode = { id: string; name: string; slug: string; path: string; kind: string; productCount: number; children: TreeNode[] };
export type User = { id: string; email: string | null; name: string | null; phone: string | null };

const liveCatalogue = {
  tree: () => api<{ tree: TreeNode[] }>('/api/m/catalogue/tree').then(r => r.tree),
  list: (p: { path?: string; q?: string; offset?: number; limit?: number }) =>
    api<{ items: Card[]; total: number }>(`/api/m/catalogue/list?${new URLSearchParams({ path: p.path ?? '', q: p.q ?? '', offset: String(p.offset ?? 0), limit: String(p.limit ?? 24) })}`),
  product: (slug: string) => api<{ product: Product; path: string }>(`/api/m/catalogue/product?${slug.startsWith('id:') ? 'id=' + encodeURIComponent(slug.slice(3)) : 'slug=' + encodeURIComponent(slug)}`),
};

const liveAuth = {
  login: (email: string, password: string) => api<{ token: string; user: User }>('/api/m/auth/login', { body: { email, password } }),
  register: (name: string, email: string, password: string) => api<{ token: string; user: User }>('/api/m/auth/register', { body: { name, email, password } }),
  me: () => api<{ user: User }>('/api/m/auth/me'),
  logout: () => api<{ ok: true }>('/api/m/auth/logout', { method: 'POST', body: {} }),
  forgot: (email: string) => api<{ ok: true }>('/api/m/auth/forgot', { body: { email } }),
};

export const catalogue: typeof liveCatalogue = LIVE ? liveCatalogue : (mock.catalogue as unknown as typeof liveCatalogue);
export const authApi: typeof liveAuth = LIVE ? liveAuth : (mock.authApi as unknown as typeof liveAuth);
