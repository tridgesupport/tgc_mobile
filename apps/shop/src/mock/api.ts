import type { Card, ListQuery, OtpReply, Product, User } from '../api';
import { PRODUCTS, buildTree, byId, listProducts, toCard, type MockProduct } from './catalogue';

/** In-memory "server" used when EXPO_PUBLIC_SHOP_API is not 'live'. */
const wait = <T,>(v: T, ms = 220) => new Promise<T>(r => setTimeout(() => r(v), ms));
export class MockError extends Error { constructor(m: string, public status = 400) { super(m); } }

const strip = (p: MockProduct): Product => {
  const { paths: _p, tags: _t, leaves: _l, ...rest } = p;
  return rest as Product;
};

export const catalogue = {
  tree: () => wait(buildTree()),
  list: (p: ListQuery) => wait(listProducts(p)),
  product: (slug: string) => {
    const p = byId(slug.startsWith('id:') ? slug.slice(3) : slug);
    if (!p) return Promise.reject(new MockError('This gift is no longer available.', 404));
    const related = PRODUCTS.filter(x => x.id !== p.id && x.paths.some(a => p.paths.includes(a))).slice(0, 6).map(x => toCard(x));
    return wait({ product: { ...strip(p), related }, path: p.paths[0] ?? '' });
  },
};

// ---- auth (any password of 6+ chars works; accounts are remembered on the device) ----
const accounts = new Map<string, { user: User; password: string }>();
let n = 1;
export const authApi = {
  deleteAccount: async () => wait({ ok: true as const }),
  login: async (email: string, password: string) => {
    const a = accounts.get(email.toLowerCase());
    if (a && a.password !== password) throw new MockError('Incorrect email or password.', 401);
    const user = a?.user ?? { id: `u${n++}`, email, name: email.split('@')[0], phone: null };
    if (password.length < 6) throw new MockError('Password must be at least 6 characters.', 401);
    return wait({ token: `mock-${user.id}`, user });
  },
  register: async (name: string, email: string, password: string) => {
    if (password.length < 6) throw new MockError('Password must be at least 6 characters.');
    if (accounts.has(email.toLowerCase())) throw new MockError('An account with this email already exists.', 409);
    const user = { id: `u${n++}`, email, name, phone: null };
    accounts.set(email.toLowerCase(), { user, password });
    return wait({ token: `mock-${user.id}`, user });
  },
  me: () => Promise.reject(new MockError('Not signed in', 401)),
  logout: () => wait({ ok: true as const }, 50),
  forgot: (_e: string) => wait({ ok: true as const }),
  reset: async (email: string, _token: string, password: string) => {
    if (password.length < 8) throw new MockError('Password must be at least 8 characters.');
    const a = accounts.get(email.toLowerCase());
    if (a) a.password = password;
    return wait({ ok: true as const });
  },
  otpSend: (_phone: string) => wait({ ok: true as const }),
  otpVerify: async (phone: string, otp: string, token?: string, email?: string): Promise<OtpReply> => {
    if (!token && otp !== '123456') throw new MockError('That code is not right. (Demo code: 123456)');
    if (!email) return wait({ needsEmail: true, token: 'mock-otp' });
    const user = { id: `u${n++}`, email, name: email.split('@')[0], phone };
    return wait({ token: `mock-${user.id}`, user });
  },
  magicSend: (_email: string) => wait({ ok: true as const }),
  magicVerify: (email: string, _token: string) => {
    const user = accounts.get(email.toLowerCase())?.user ?? { id: `u${n++}`, email, name: email.split('@')[0], phone: null };
    return wait({ token: `mock-${user.id}`, user });
  },
};

export const inquiryApi = {
  send: (_draft: unknown) => wait({ ok: true as const, routedToMaker: false }),
};

// ---- find a gift (rule-based) ----
export type FindResult = { id: string; title: string; brand: string; price: number | null; image: string; line: string; slug: string };
export type FindResponse = {
  view: 'questions' | 'results';
  flow?: { base: string; message: string; first: { slot: string; question: string; why?: string; options: { label: string; add_text: string }[] } };
  results?: FindResult[]; heading?: string; note?: string; error?: string;
  refine?: { label: string; query: string }[]; vibes?: { label: string; query: string }[];
};
const WORDS: Record<string, string[]> = {
  him: ['dad', 'father', 'husband', 'boyfriend', 'brother', 'men', 'him', 'he'], her: ['mom', 'mother', 'wife', 'girlfriend', 'sister', 'her', 'she', 'women'],
  kids: ['kid', 'child', 'son', 'daughter', 'baby', 'nephew', 'niece'], couples: ['couple', 'wedding', 'anniversary', 'partner'],
  corporate: ['client', 'office', 'boss', 'colleague', 'team', 'corporate'], diwali: ['diwali', 'festival', 'festive'], birthday: ['birthday', 'bday'], housewarming: ['home', 'house', 'housewarming', 'new home'],
};
export function findApi(query: string, answered: boolean): Promise<FindResponse> {
  const q = query.toLowerCase();
  const terms = q.split(/[^a-z]+/).filter(t => t.length > 2);
  const budget = (q.match(/under\s*(?:rs\.?|₹)?\s*(\d[\d,]*)/) ?? q.match(/below\s*(?:rs\.?|₹)?\s*(\d[\d,]*)/))?.[1];
  const max = budget ? parseInt(budget.replace(/,/g, ''), 10) : Infinity;
  const hits = new Set<string>();
  for (const [leaf, ws] of Object.entries(WORDS)) if (ws.some(w => q.includes(w))) hits.add(leaf);
  const scored = PRODUCTS.filter(p => !p.soldOut && (p.price ?? 0) <= max).map(p => {
    let s = 0;
    for (const t of terms) { if (p.tags.includes(t)) s += 3; if (p.name.toLowerCase().includes(t)) s += 2; if (p.description.toLowerCase().includes(t)) s += 1; }
    for (const l of hits) if (p.leaves.includes(l)) s += 4;
    if (/budget|cheap|affordable/.test(q) && (p.price ?? 1e9) < 1000) s += 2;
    if (/premium|luxury|special/.test(q) && (p.price ?? 0) > 3000) s += 2;
    return { p, s };
  }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  if (!answered && !budget && !/budget|premium|luxury|cheap|affordable/.test(q)) {
    return wait({ view: 'questions', flow: { base: query, message: '', first: { slot: 'budget', question: "What's your budget?", why: 'So we only show gifts that fit.', options: [
      { label: 'Under ₹1,000', add_text: 'under 1000' }, { label: '₹1,000–2,500', add_text: 'under 2500' }, { label: '₹2,500–5,000', add_text: 'under 5000' }, { label: 'Treat them', add_text: 'premium' }] } } }, 450);
  }
  const results = scored.slice(0, 8).map(({ p }) => ({
    id: p.id, slug: p.slug, title: p.name, brand: p.brand, price: p.price ?? null, image: p.assets[0].url,
    line: `${p.description.split('.')[0]}.`,
  }));
  return wait({
    view: 'results', heading: results.length ? 'Our suggestions' : 'Nothing quite matched', results,
    error: results.length ? undefined : 'Try different words or a higher budget.',
    refine: [{ label: 'Cheaper', query: `${query} budget` }, { label: 'More premium', query: `${query} premium` }],
    vibes: [{ label: 'Something festive', query: `${query} festive` }, { label: 'Personal & handmade', query: `${query} personal handmade` }],
  }, 600);
}

// ---- delivery + payment ----
export const FREE_SHIP_ABOVE = 3000;
export function quoteDelivery(pin: string, subtotal: number): Promise<{ fee: number; eta: string; serviceable: boolean }> {
  if (!/^\d{6}$/.test(pin)) return Promise.reject(new MockError('Enter a 6-digit pincode.'));
  if (pin.startsWith('9') || pin.startsWith('0')) return wait({ fee: 0, eta: '', serviceable: false });
  const metro = /^(11|40|56|60|70|50)/.test(pin);
  return wait({ fee: subtotal >= FREE_SHIP_ABOVE ? 0 : metro ? 99 : 149, eta: metro ? '2–4 days' : '4–7 days', serviceable: true });
}
/** Fake Razorpay: succeeds unless the card number ends in 0000. */
export const payFake = (method: string, ref: string) =>
  new Promise<{ paymentId: string }>((res, rej) => setTimeout(() => ref.endsWith('0000') ? rej(new MockError('Payment declined by the bank.')) : res({ paymentId: `pay_${Date.now().toString(36)}` }), 1400));
