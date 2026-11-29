import * as SecureStore from 'expo-secure-store';
import * as mock from './mock/api';

export const BASE = (process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3100').replace(/\/$/, '');
// The dev deployment sits behind Vercel Deployment Protection. Its "Protection Bypass
// for Automation" secret is sent as a header on every request (API and pictures).
const BYPASS = process.env.EXPO_PUBLIC_VERCEL_BYPASS || '';
export const bypassHeaders: Record<string, string> = BYPASS ? { 'x-vercel-protection-bypass': BYPASS } : {};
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
  // A form sets its own Content-Type (with the boundary).
  const form = init.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: { ...bypassHeaders, ...(form ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: init.body === undefined ? undefined : form ? (init.body as FormData) : JSON.stringify(init.body),
    });
  } catch { throw new ApiError("Can't reach the server. Check your connection.", 0); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError((data && typeof data.error === 'string' && data.error) || 'Something went wrong.', res.status);
  return data as T;
}

/** Web image URLs are relative (/api/image?url=...): point them at the site. */
export const img = (u?: string | null) => (!u ? null : u.startsWith('/') ? BASE + u : u);

/** Like `img`, plus the bypass header (and the token for the customer's own hamper pictures). */
export const imgSource = (u?: string | null) => {
  const uri = img(u) ?? undefined;
  // Only our own host gets the bypass secret; external pictures must never see it.
  const ours = !!uri && uri.startsWith(BASE);
  const headers: Record<string, string> = ours ? { ...bypassHeaders } : {};
  if (ours && token && u?.startsWith('/api/hampers/')) headers.Authorization = `Bearer ${token}`;
  return { uri, headers };
};

export const LIVE = process.env.EXPO_PUBLIC_SHOP_API === 'live';

export type Asset = { url: string; type: 'image' | 'video' };
export type Card = { id?: string; slug: string; name: string; brand: string; price: number | null; priceVisible: boolean; soldOut: boolean; minOrderQty?: number; image: Asset | null; path: string; isHamper: boolean };
export type Variant = { id: string; shopifyVariantId: string; title?: string; price?: number; availableForSale: boolean; quantityAvailable: number };
export type Product = {
  id?: string; enquireOnly?: boolean; name: string; slug: string; brand: string; description: string;
  price?: number; priceVisible: boolean; soldOut: boolean; minOrderQty: number;
  deliveryDays?: number; returnable?: boolean; returnDays?: number;
  acceptsCustomerQueries?: boolean; acceptsCustomOrders?: boolean;
  assets: Asset[]; variants: Variant[]; hamperItems?: { title: string; price: number }[]; related?: Card[];
};
export type TreeNode = { id: string; name: string; slug: string; path: string; kind: string; productCount: number; children: TreeNode[] };
export type User = { id: string; email: string | null; name: string | null; phone: string | null };

export type PriceRange = '0-2500' | '2500-5000' | '5000-10000' | '10000-20000' | '20000+';
export type CatalogueSort = 'selection' | 'low' | 'high' | 'name';
export type ListQuery = { path?: string; q?: string; offset?: number; limit?: number; sort?: CatalogueSort; brands?: string[]; prices?: PriceRange[] };
/** `total` counts the filtered list; `all` and `brands` describe it before brand/price filtering. */
export type ListPage = { items: Card[]; total: number; all: number; brands: string[] };

function listQuery(p: ListQuery) {
  const s = new URLSearchParams({ path: p.path ?? '', q: p.q ?? '', offset: String(p.offset ?? 0), limit: String(p.limit ?? 24), sort: p.sort ?? 'selection' });
  p.brands?.forEach(b => s.append('brand', b));
  p.prices?.forEach(r => s.append('price', r));
  return s.toString();
}

const liveCatalogue = {
  tree: () => api<{ tree: TreeNode[] }>('/api/m/catalogue/tree').then(r => r.tree),
  list: (p: ListQuery) => api<ListPage>(`/api/m/catalogue/list?${listQuery(p)}`),
  product: (slug: string) => api<{ product: Product; path: string }>(`/api/m/catalogue/product?${slug.startsWith('id:') ? 'id=' + encodeURIComponent(slug.slice(3)) : 'slug=' + encodeURIComponent(slug)}`),
};

const liveAuth = {
  login: (email: string, password: string) => api<{ token: string; user: User }>('/api/m/auth/login', { body: { email, password } }),
  register: (name: string, email: string, password: string) => api<{ token: string; user: User }>('/api/m/auth/register', { body: { name, email, password } }),
  me: () => api<{ user: User }>('/api/m/auth/me'),
  logout: () => api<{ ok: true }>('/api/m/auth/logout', { method: 'POST', body: {} }),
  forgot: (email: string) => api<{ ok: true }>('/api/m/auth/forgot', { body: { email } }),
};

export type ServerLine = { slug: string; variantId: string; name: string; brand: string; image: string | null; qty: number; minOrderQty?: number; path: string; hamper: boolean; variant: string | null; parts: string[]; price: number | null; soldOut: boolean };
export type LineRef = { slug: string; variantId: string };
export type CartOp =
  | ({ op: 'add' | 'remove' } & LineRef)
  | ({ op: 'qty'; qty: number } & LineRef)
  | { op: 'clear' }
  | { op: 'merge'; items: LineRef[] };
export type WishOp = { op: 'toggle'; slug: string } | { op: 'merge'; slugs: string[] };
export type CartData = { lines: ServerLine[]; requiresInquiry?: boolean };
export type WishData = { items: Card[] };

// Signed-in cart and wishlist: the same rows the website uses. Live only; demo mode keeps them on the device.
export const cartApi = {
  get: () => api<CartData>('/api/m/cart'),
  send: (op: CartOp) => api<CartData>('/api/m/cart', { body: op }),
};
export const wishApi = {
  get: () => api<WishData>('/api/m/wishlist'),
  send: (op: WishOp) => api<WishData>('/api/m/wishlist', { body: op }),
};

// The AI hampers made from a search: the same ones the website shows. Signed in, live only.
export type HamperSummary = { id: string; batchId: string | null; title: string; request: string | null; status: 'generating' | 'ready' | 'failed'; totalInr: number | null; error: string | null; image: string | null };
export type HamperDetail = Pick<HamperSummary, 'id' | 'title' | 'status' | 'totalInr' | 'error' | 'image'> & {
  caption: string | null; description: string;
  items: { id: string; name: string; brand: string | null; priceInr: number | null; imageUrl: string | null; slug: string | null }[];
};
export const hamperApi = {
  start: (body: { request: string; budget: number | null; productIds: string[]; count?: number }) => api<{ batchId: string | null; ids: string[]; message: string }>('/api/hampers/ai', { body }),
  list: () => api<{ hampers: HamperSummary[] }>('/api/m/hampers').then(r => r.hampers),
  get: (id: string) => api<{ hamper: HamperDetail }>(`/api/m/hampers/${encodeURIComponent(id)}`).then(r => r.hamper),
};

// Bespoke requests and the chat with makers: the same ones the website shows. Signed in, live only.
export type BespokeRequest = {
  id: string; title: string; brief: string; occasion: string | null; budgetMin: number | null; budgetMax: number | null;
  neededBy: string | null; status: 'open' | 'in_chat' | 'ordered' | 'closed' | 'cancelled' | 'expired'; statusLabel: string; canClose: boolean; createdAt: string;
};
export type BespokeMaker = { recipientId: string; name: string; unread: number };
export type BespokeDraft = { title: string; brief: string; occasion: string; budgetMin: string; budgetMax: string; neededBy: string };
export type BespokeMessage = {
  id: string; sender: 'customer' | 'maker'; kind: string; body: string; createdAt: string;
  attachments: { url: string; name: string; type: 'image' | 'pdf' }[] | null;
  product?: { id: string; title: string; price: number | null; image: string | null } | null;
};
const bespokePath = (id: string) => `/api/m/bespoke/${encodeURIComponent(id)}`;
const messagesPath = (id: string) => `/api/bespoke/${encodeURIComponent(id)}/messages`;
export const bespokeApi = {
  list: () => api<{ requests: BespokeRequest[] }>('/api/m/bespoke').then(r => r.requests),
  create: (draft: BespokeDraft) => api<{ id: string }>('/api/m/bespoke', { body: draft }),
  get: (id: string) => api<{ request: BespokeRequest; makers: BespokeMaker[] }>(bespokePath(id)),
  cancel: (id: string) => api<{ ok: true }>(bespokePath(id), { body: { action: 'cancel' } }),
  messages: (id: string, recipient: string) =>
    api<{ messages: BespokeMessage[]; open: boolean }>(`${messagesPath(id)}?recipient=${encodeURIComponent(recipient)}`),
  send: (id: string, recipient: string, text: string) => {
    const form = new FormData();
    form.append('recipient', recipient);
    form.append('body', text);
    return api<{ ok: true }>(messagesPath(id), { body: form });
  },
};

// A question about one product: the server picks the opted-in maker or TGC Concierge.
export type InquiryDraft = { slug: string; quantity: number; note: string; desiredDelivery: string };
const liveInquiry = {
  send: (draft: InquiryDraft) => api<{ ok: true; routedToMaker: boolean }>('/api/m/inquiry', { body: draft }),
};

export const inquiryApi: typeof liveInquiry = LIVE ? liveInquiry : mock.inquiryApi;
export const catalogue: typeof liveCatalogue =LIVE ? liveCatalogue : (mock.catalogue as unknown as typeof liveCatalogue);
export const authApi: typeof liveAuth = LIVE ? liveAuth : (mock.authApi as unknown as typeof liveAuth);
