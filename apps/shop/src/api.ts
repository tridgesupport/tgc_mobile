import * as SecureStore from 'expo-secure-store';
import type { AgoraJoin, CallAction, CallView } from '@tgc/ui';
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

/** `body` is the server's error reply, for callers that branch on it (checkout's 409s). */
export class ApiError extends Error { constructor(message: string, public status: number, public body?: { error?: string; problems?: string[]; errors?: string[] }) { super(message); } }

export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  // A form sets its own Content-Type (with the boundary).
  const form = init.body instanceof FormData;
  let res: Response;
  try {
    res = await fetch(BASE + path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: { ...(form ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: init.body === undefined ? undefined : form ? (init.body as FormData) : JSON.stringify(init.body),
      signal: init.signal,
    });
  } catch (e) {
    // A cancelled request stays an AbortError so the caller can tell it from a network failure.
    if (init.signal?.aborted) throw e;
    throw new ApiError("Can't reach the server. Check your connection.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError((data && typeof data.error === 'string' && data.error) || 'Something went wrong.', res.status, data ?? undefined);
  return data as T;
}

/** Web image URLs are relative (/api/image?url=...): point them at the site. */
export const img = (u?: string | null) => (!u ? null : u.startsWith('/') ? BASE + u : u);

/** Like `img`, plus the token for the customer's own hamper pictures. */
export const imgSource = (u?: string | null) => {
  const uri = img(u) ?? undefined;
  // Only our own host gets the token; external pictures must never see it.
  const ours = !!uri && uri.startsWith(BASE);
  const headers: Record<string, string> = {};
  if (ours && token && u?.startsWith('/api/hampers/')) headers.Authorization = `Bearer ${token}`;
  return { uri, headers };
};

export const LIVE = process.env.EXPO_PUBLIC_SHOP_API === 'live';

export type Asset = { url: string; type: 'image' | 'video' };
export type Card = { id?: string; slug: string; name: string; brand: string; price: number | null; priceVisible: boolean; soldOut: boolean; minOrderQty?: number; image: Asset | null; path: string; isHamper: boolean };
/** A product that goes with the one being viewed, with the one variant to add (null = none to choose). */
export type PairCard = Card & { variant: { id: string; title?: string } | null; hasOptions: boolean };
export type Variant = { id: string; shopifyVariantId: string; title?: string; price?: number; availableForSale: boolean; quantityAvailable: number };
export type Product = {
  id?: string; enquireOnly?: boolean; name: string; slug: string; brand: string; description: string;
  price?: number; priceVisible: boolean; soldOut: boolean; minOrderQty: number;
  deliveryDays?: number; returnable?: boolean; returnDays?: number;
  acceptsCustomerQueries?: boolean; acceptsCustomOrders?: boolean;
  assets: Asset[]; variants: Variant[]; hamperItems?: { title: string; price?: number }[]; related?: Card[]; pairsWith?: PairCard[];
};
export type TreeNode = { id: string; name: string; slug: string; path: string; kind: string; productCount: number; children: TreeNode[]; /** A product photo for the collection; absent on older servers. */ image?: { url: string } | null };
export type User = { id: string; email: string | null; name: string | null; phone: string | null };
export type OtpReply = { token: string; user: User; needsEmail?: false } | { needsEmail: true; token: string };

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
  deleteAccount: () => api<{ ok: true }>('/api/m/auth/delete-account', { method: 'POST', body: {} }),
  forgot: (email: string) => api<{ ok: true }>('/api/m/auth/forgot', { body: { email, app: true } }),
  reset: (email: string, token: string, password: string) => api<{ ok: true }>('/api/m/auth/reset', { body: { email, token, password } }),
  otpSend: (phone: string) => api<{ ok: true }>('/api/m/auth/otp-send', { body: { phone } }),
  /** A new number also needs an email: call again with the returned `token` and the email. */
  otpVerify: (phone: string, otp: string, token?: string, email?: string) => api<OtpReply>('/api/m/auth/otp-verify', { body: { phone, otp, token, email } }),
  magicSend: (email: string) => api<{ ok: true }>('/api/m/auth/magic-send', { body: { email } }),
  magicVerify: (email: string, token: string) => api<{ token: string; user: User }>('/api/m/auth/magic-verify', { body: { email, token } }),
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
  caption: string | null; description: string; kind: 'ai' | 'custom';
  /** A built hamper that can go in the cart. */
  canBuy: boolean;
  items: { id: string; name: string; brand: string | null; priceInr: number | null; imageUrl: string | null; slug: string | null }[];
};
export const hamperApi = {
  start: (body: { request: string; budget: number | null; productIds: string[]; count?: number }) => api<{ batchId: string | null; ids: string[]; message: string }>('/api/hampers/ai', { body }),
  list: (kind: 'ai' | 'custom' = 'ai') => api<{ hampers: HamperSummary[] }>(`/api/m/hampers?kind=${kind}`).then(r => r.hampers),
  get: (id: string) => api<{ hamper: HamperDetail }>(`/api/m/hampers/${encodeURIComponent(id)}`).then(r => r.hamper),
  addToCart: (id: string) => api<{ ok: true }>(`/api/m/hampers/${encodeURIComponent(id)}/cart`, { method: 'POST', body: {} }),
};

// The hamper builder: one product per slot, saved as a draft on the account. Money here is in paise.
export type SlotRole = 'hero' | 'treat' | 'keepsake' | 'wellness' | 'wrap';
/** Mirrors the website's `SLOTS` (gift-collective lib/builder.ts). */
export const SLOTS: { role: SlotRole; label: string; hint: string; required: boolean }[] = [
  { role: 'hero', label: 'The main gift', hint: 'The piece the hamper is built around', required: true },
  { role: 'treat', label: 'A treat', hint: 'Something to enjoy', required: false },
  { role: 'keepsake', label: 'A keepsake', hint: 'Something to keep', required: false },
  { role: 'wellness', label: 'Wellness', hint: 'Something calming', required: false },
  { role: 'wrap', label: 'The wrap', hint: 'Box, pouch or card', required: false },
];
export type Slots = Partial<Record<SlotRole, string | null>>;
export type Draft = { id: string; title: string; budgetPaise: number | null; slots: Slots; status: 'draft' | 'saved'; hamperId: string | null };
export type BuilderProduct = { id: string; slug: string; name: string; brand: string; pricePaise: number; imageUrl?: string };
/** `products` holds the chosen ones that can still be bought, keyed by id; `check` is the server's review. */
export type DraftDetails = { draft: Draft; products: Record<string, BuilderProduct>; check: { ok: boolean; errors: string[]; totalPaise: number; budgetOk: boolean; filled: number } };
const draftPath = (id: string) => `/api/m/builder/drafts/${encodeURIComponent(id)}`;
export const builderApi = {
  list: () => api<{ drafts: Draft[] }>('/api/m/builder/drafts').then(r => r.drafts),
  create: (budgetPaise: number | null) => api<{ draft: Draft }>('/api/m/builder/drafts', { body: { budgetPaise } }).then(r => r.draft),
  get: (id: string) => api<DraftDetails>(draftPath(id)),
  patch: (id: string, slots: Slots) => api<{ draft: Draft }>(draftPath(id), { method: 'PATCH', body: { slots } }),
  remove: (id: string) => api<{ ok: true }>(draftPath(id), { method: 'DELETE' }),
  save: (id: string) => api<{ hamperId: string }>(`${draftPath(id)}/save`, { method: 'POST', body: {} }),
  options: (role: SlotRole, q: string, maxPaise: number | null) => {
    const s = new URLSearchParams({ role, q });
    if (maxPaise != null) s.set('maxPaise', String(Math.max(0, maxPaise)));
    return api<{ options: BuilderProduct[] }>(`/api/m/builder/options?${s}`).then(r => r.options);
  },
};

export type ServerNotification = { id: string; kind: string; createdAt: string; title?: string; compositionId?: string; requestId?: string };
export const notificationsApi = {
  list: () => api<{ notifications: ServerNotification[] }>('/api/m/notifications').then(r => r.notifications),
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
const messagesPath = (id: string) => `${bespokePath(id)}/messages`;
export const bespokeApi = {
  list: () => api<{ requests: BespokeRequest[] }>('/api/m/bespoke').then(r => r.requests),
  create: (draft: BespokeDraft) => api<{ id: string }>('/api/m/bespoke', { body: draft }),
  get: (id: string) => api<{ request: BespokeRequest; makers: BespokeMaker[] }>(bespokePath(id)),
  cancel: (id: string) => api<{ ok: true }>(bespokePath(id), { body: { action: 'cancel' } }),
  /** `peek` reads without marking the thread read. */
  messages: (id: string, recipient: string, peek = false) =>
    api<{ messages: BespokeMessage[]; open: boolean; blockedBy?: string | null; call: CallView | null }>(`${messagesPath(id)}?recipient=${encodeURIComponent(recipient)}${peek ? '&peek=1' : ''}`),
  call: (id: string, recipient: string, action: CallAction, callId?: string) =>
    api<{ call: CallView | null; agora?: AgoraJoin | null }>(`${bespokePath(id)}/call`, { body: { recipient, action, callId } }),
  send: (id: string, recipient: string, text: string) => {
    const form = new FormData();
    form.append('recipient', recipient);
    form.append('body', text);
    return api<{ ok: true }>(messagesPath(id), { body: form });
  },
  block: (id: string, recipient: string, blocked: boolean) => api<{ ok: true }>(`${bespokePath(id)}/block`, { body: { recipient, blocked } }),
};

export const safetyApi = {
  report: (body: { targetType: 'conversation' | 'message' | 'ai_result' | 'ai_hamper' | 'ai_text'; targetId: string; reason: string; note?: string; requestId?: string; recipientId?: string }) =>
    api<{ ok: true }>('/api/m/report', { body }),
};

// Push tokens let a call ring this phone when the app is closed.
export const pushApi = {
  register: (body: { token: string; platform: string; app_version?: string }) => api<{ ok: true }>('/api/m/push-tokens', { body }),
  remove: (token: string) => api<{ ok: true }>('/api/m/push-tokens', { method: 'DELETE', body: { token } }),
};

// A question about one product: the server picks the opted-in maker or TGC Concierge.
export type InquiryDraft = { slug: string; quantity: number; note: string; desiredDelivery: string };
const liveInquiry = {
  send: (draft: InquiryDraft) => api<{ ok: true; routedToMaker: boolean }>('/api/m/inquiry', { body: draft }),
};

// Addresses, delivery pricing, checkout and orders: the website's own routes and rows. Live only.
export type DeliveryAddress = {
  recipientName: string; phone: string; altPhone?: string; flat: string; wing?: string; building: string; landmark: string;
  road?: string; area: string; pincode: string; kind: 'home' | 'office'; accessNotes?: string; lat?: number; lng?: number;
};
export type SavedAddress = { id: string; label: string | null; address: DeliveryAddress; isDefault: boolean };
export const addressApi = {
  list: () => api<{ addresses: SavedAddress[] }>('/api/m/addresses').then(r => r.addresses),
  save: (address: DeliveryAddress) => api<{ address: SavedAddress }>('/api/m/addresses', { body: { address } }),
  remove: (id: string) => api<unknown>(`/api/m/addresses/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  makeDefault: (id: string) => api<unknown>(`/api/m/addresses/${encodeURIComponent(id)}`, { method: 'PATCH', body: { default: true } }),
};

export type ItemsQuote = {
  quoteId: string; totalPaise: number; lines: { key: string; label: string; paise: number }[]; label: string; route: string;
  arrivesBy: string; expressAvailable: boolean; free: boolean;
};
export type QuoteReply = { enabled: boolean; quote: ItemsQuote | null; reason?: string; problems?: string[] };
export const deliveryApi = {
  pincode: (pin: string) => api<{ serviceable: boolean; area?: string; lat?: number; lng?: number }>(`/api/m/delivery/pincode?pin=${encodeURIComponent(pin)}`),
  quote: (body: { addressFree?: boolean; pincode?: string; lat?: number; lng?: number; options: { express: boolean; timeSlot: boolean } }) =>
    api<QuoteReply>('/api/m/delivery/quote', { body }),
};

export type CheckoutDetails = {
  customerName: string; customerPhone: string; address?: DeliveryAddress; desiredDelivery: string; notes: string;
  giftingType: 'standard' | 'address-free'; recipientEmail?: string; recipientPhone?: string; giftMessage?: string; quoteId?: string; slot?: string;
};
/** `orderId` means the order was placed without payment (price on request only). */
export type CheckoutStart = { orderId?: string; id?: string };
export type PaymentResult = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
export const checkoutApi = {
  start: (expectedTotal: number, details: CheckoutDetails) => api<CheckoutStart>('/api/m/checkout/create-order', { body: { expectedTotal, details } }),
  verify: (result: PaymentResult) => api<{ success: boolean; orderId: string }>('/api/m/checkout/verify', { body: result }),
  /** The hosted payment page; it redirects back to `PAY_RETURN`. */
  payUrl: (razorpayOrderId: string) => `${BASE}/api/m/checkout/pay?order=${encodeURIComponent(razorpayOrderId)}`,
};
export const PAY_RETURN = 'tgcshop://checkout/done';

export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'address_provided';
export type OrderItem = {
  id?: string; productSlug: string; name: string; brand: string; quantity: number; price?: number; priceVisible: boolean; imageUrl?: string;
  collectionName: string; kind?: 'product' | 'hamper' | 'listing'; parts?: { name: string; price?: number; productId?: string }[];
};
/** Amounts are rupees (`totalAmount` includes delivery), except `deliveryPaise`. */
export type Order = {
  id: string; type: 'inquiry' | 'checkout'; submittedAt: string; customerName: string; customerEmail: string; customerPhone: string;
  items?: OrderItem[]; totalAmount?: number; deliveryPaise?: number; paymentId?: string; paymentStatus?: 'pending' | 'paid' | 'failed';
  productName?: string; quantity?: number; price?: number;
  desiredDelivery: string; deliveryAddress: string; deliveryAddressJson?: DeliveryAddress; notes: string; status: OrderStatus;
  giftingType?: 'standard' | 'address-free'; recipientEmail?: string; recipientPhone?: string; giftMessage?: string;
  trackingNumber?: string; trackingUrl?: string;
  /** Sent to the buyer of an address-free gift: the share link needs it. */
  giftCode?: string;
};
export const ordersApi = {
  list: () => api<{ orders: Order[] }>('/api/m/orders').then(r => r.orders),
  get: (id: string) => api<{ order: Order }>(`/api/m/orders/${encodeURIComponent(id)}`).then(r => r.order),
};

// A gift brief and the gift composed from it. Signed in, live only.
export type BriefDraft = { recipient: string; occasion: string; budget: number | null; notes: string; deliveryBy: string };
export type Composition = {
  title: string; summary: string; totalPaise: number | null; budgetOk: boolean;
  items: { product: (Card & { hasVariants: boolean; variantId: string }) | null; role: string; reason: string; pricePaise: number | null }[];
};
export const briefApi = {
  create: (draft: BriefDraft) => api<{ id: string }>('/api/m/briefs', { body: draft }),
  status: (id: string) => api<{ status: 'submitted' | 'composed' | 'failed'; compositionId: string | null }>(`/api/m/briefs/${encodeURIComponent(id)}`),
  composition: (id: string) => api<Composition>(`/api/m/compositions/${encodeURIComponent(id)}`),
};

// An address-free gift: whoever has the link adds where it should go. No sign-in.
export type UnwrapGift = { senderName: string; giftMessage: string | null; items: { name: string; image: string | null; qty: number }[]; received: boolean };
const unwrapPath = (orderId: string, code: string) => `/api/m/unwrap/${encodeURIComponent(orderId)}?c=${encodeURIComponent(code)}`;
export const unwrapApi = {
  get: (orderId: string, code: string) => api<UnwrapGift>(unwrapPath(orderId, code)),
  submit: (orderId: string, code: string, body: { address: DeliveryAddress; desiredDelivery: string }) => api<{ ok: true }>(unwrapPath(orderId, code), { body }),
};
/** The link the buyer shares; it hands over to the app on the recipient's phone. */
export const unwrapLink = (orderId: string, code: string) => `${BASE}/api/m/open?to=unwrap&order=${encodeURIComponent(orderId)}&c=${encodeURIComponent(code)}`;

export const inquiryApi: typeof liveInquiry = LIVE ? liveInquiry : mock.inquiryApi;
export const catalogue: typeof liveCatalogue =LIVE ? liveCatalogue : (mock.catalogue as unknown as typeof liveCatalogue);
export const authApi: typeof liveAuth = LIVE ? liveAuth : (mock.authApi as unknown as typeof liveAuth);
