import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import { authApi, cartApi, wishApi, loadToken, setToken, LIVE, User, Card, CartData, CartOp, ServerLine, WishData } from './api';
import { useSynced } from './synced';
import { registerPush, unregisterPush } from './push';

type AuthCtx = { user: User | null; loading: boolean; signIn: (t: string, u: User) => Promise<void>; signOut: () => Promise<void>; updateUser: (p: Partial<User>) => void };
const Auth = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Auth);

/** `custom` lists what is inside a hamper. A device-only hamper has a `custom-` key; a saved one comes from the account. */
export type CartLine = { key: string; slug: string; variantId?: string; name: string; brand: string; price: number | null; image: string | null; qty: number; minOrderQty?: number; variant?: string; custom?: string[]; soldOut?: boolean };
export const lineKey = (slug: string, variantId = '') => `${slug}|${variantId}`;
export const MAX_QTY = 5;
export const maxQtyFor = (moq = 1) => (moq > 1 ? Math.min(500, Math.max(MAX_QTY, moq * 10)) : MAX_QTY);
type CartCtx = {
  lines: CartLine[]; count: number; total: number; loading: boolean; error: Error | null; retry: () => void;
  add: (c: Card, qty?: number, opts?: { variant?: string; variantId?: string; price?: number; minOrderQty?: number; custom?: string[] }) => void;
  setQty: (key: string, qty: number) => void; remove: (key: string) => void; clear: () => void;
};
const Cart = createContext<CartCtx>(null!);
export const useCart = () => useContext(Cart);
/** `items` is set only when the list comes from the account; otherwise look the slugs up. */
type Wish = { slugs: string[]; items?: Card[]; loading: boolean; error: Error | null; retry: () => void; toggle: (slug: string, card?: Card) => void; has: (slug: string) => boolean };
const WishC = createContext<Wish>(null!);
export const useWishlist = () => useContext(WishC);

// ---- orders, addresses, notifications (device-local in demo mode) ----
export type Address = { id: string; name: string; phone: string; line1: string; city: string; state: string; pin: string };
export type OrderStatus = 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
export type Order = {
  id: string; createdAt: number; status: OrderStatus; lines: CartLine[]; subtotal: number; delivery: number; total: number;
  address: Address; giftMessage?: string; payment: string; paymentId: string; tracking?: string;
};
export type Notice = { id: string; at: number; title: string; body: string; read: boolean; href?: string };
/** The AI hamper being pictured, kept so it is still watched after a restart. */
export type PendingHamper = { batchId: string; email: string | null; at: number };
type Data = { orders: Order[]; addresses: Address[]; notices: Notice[]; pendingHamper?: PendingHamper | null };
type DataCtx = Data & {
  addAddress: (a: Omit<Address, 'id'>) => Address; removeAddress: (id: string) => void;
  placeOrder: (o: Omit<Order, 'id' | 'createdAt' | 'status'>) => Order; cancelOrder: (id: string) => void;
  markRead: (id?: string) => void; unread: number;
  trackHamper: (p: PendingHamper) => void;
  /** Stops watching; a notice, if given, goes into the inbox once. */
  finishHamper: (notice: Omit<Notice, 'at' | 'read'> | null) => void;
  deleteAccount: () => Promise<void>;
};
const DataC = createContext<DataCtx>(null!);
export const useData = () => useContext(DataC);
const EMPTY: Data = { orders: [], addresses: [], notices: [] };

const CART_KEY = 'tgc_shop_cart', WISH_KEY = 'tgc_shop_wish', DATA_KEY = 'tgc_shop_data', USER_KEY = 'tgc_shop_user';
const uid = () => Math.random().toString(36).slice(2, 8).toUpperCase();
const clamp = (n: number, moq = 1) => Math.max(Math.max(1, moq), Math.min(maxQtyFor(moq), n));

const fromServer = (l: ServerLine): CartLine => ({
  key: lineKey(l.slug, l.variantId), slug: l.slug, variantId: l.variantId, name: l.name, brand: l.brand, price: l.price, image: l.image, qty: l.qty,
  minOrderQty: l.minOrderQty ?? 1, variant: l.variant ?? undefined, custom: l.hamper ? l.parts : undefined, soldOut: l.soldOut,
});
const sameLine = (a: ServerLine, b: { slug: string; variantId: string }) => a.slug === b.slug && a.variantId === b.variantId;

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [slugs, setSlugs] = useState<string[]>([]);
  const [data, setData] = useState<Data>(EMPTY);
  const [hydrated, setHydrated] = useState(false);
  const client = useQueryClient();
  const synced = LIVE && !!user;
  const remoteCart = useSynced<CartData>(['cart', user?.id], cartApi.get, synced);
  const remoteWish = useSynced<WishData>(['wish', user?.id], wishApi.get, synced);

  useEffect(() => {
    (async () => {
      const [c, w, d, u] = await Promise.all([AsyncStorage.getItem(CART_KEY), AsyncStorage.getItem(WISH_KEY), AsyncStorage.getItem(DATA_KEY), AsyncStorage.getItem(USER_KEY)]);
      if (c) setLines(JSON.parse(c).map((l: CartLine) => ({ ...l, key: l.custom ? l.key : lineKey(l.slug, l.variantId) })));
      if (w) setSlugs(JSON.parse(w));
      if (d) setData({ ...EMPTY, ...JSON.parse(d) });
      setHydrated(true);
      if (LIVE) { if (await loadToken()) { try { setUser((await authApi.me()).user); } catch { await setToken(null); } } }
      else if (u) setUser(JSON.parse(u));
      setLoading(false);
    })();
  }, []);
  useEffect(() => { if (hydrated) AsyncStorage.setItem(CART_KEY, JSON.stringify(lines)); }, [lines, hydrated]);
  useEffect(() => { if (hydrated) AsyncStorage.setItem(WISH_KEY, JSON.stringify(slugs)); }, [slugs, hydrated]);
  useEffect(() => { if (hydrated) AsyncStorage.setItem(DATA_KEY, JSON.stringify(data)); }, [data, hydrated]);

  const signIn = useCallback(async (t: string, u: User) => {
    await setToken(t).catch(() => {}); setUser(u);
    if (!LIVE) await AsyncStorage.setItem(USER_KEY, JSON.stringify(u));
    // Demo only: live notices come from the server, and live delivery is priced at checkout (no free threshold).
    if (!LIVE) setData(d => d.notices.length ? d : { ...d, notices: [{ id: uid(), at: Date.now(), title: 'Welcome to The Gift Collective', body: 'Free delivery on orders above ₹3,000.', read: false }] });
  }, []);
  useEffect(() => { if (LIVE && user?.id) void registerPush(); }, [user?.id]);
  const signOut = useCallback(async () => {
    // While still signed in, so this phone stops ringing for this account.
    await unregisterPush();
    try { await authApi.logout(); } catch { /* token may be gone */ }
    await setToken(null).catch(() => {}); await AsyncStorage.removeItem(USER_KEY); setUser(null);
    // The next person on this phone must not see this account's hamper notices.
    setData(d => ({ ...d, pendingHamper: null, notices: d.notices.filter(n => !n.id.startsWith('hamper-')) }));
    if (LIVE) { setLines([]); setSlugs([]); client.removeQueries({ queryKey: ['cart'] }); client.removeQueries({ queryKey: ['wish'] }); client.removeQueries({ queryKey: ['orders'] }); client.removeQueries({ queryKey: ['addresses'] }); }
  }, [client]);
  const updateUser = useCallback((p: Partial<User>) => setUser(u => { if (!u) return u; const n = { ...u, ...p }; AsyncStorage.setItem(USER_KEY, JSON.stringify(n)); return n; }), []);

  // At sign-in, what was saved on the device moves to the account. It stays on the device if sending fails.
  // Runs at sign-in and app start only: later changes go straight to the server.
  const merging = useRef(false);
  useEffect(() => {
    if (!synced || !hydrated || merging.current) return;
    const items = lines.filter(l => !l.custom).map(l => ({ slug: l.slug, variantId: l.variantId ?? '' }));
    if (!items.length && !slugs.length) return;
    merging.current = true;
    (async () => {
      if (items.length && await remoteCart.run(() => cartApi.send({ op: 'merge', items }), undefined, true)) setLines(ls => ls.filter(l => l.custom));
      if (slugs.length && await remoteWish.run(() => wishApi.send({ op: 'merge', slugs }), undefined, true)) setSlugs([]);
    })().finally(() => { merging.current = false; });
  }, [synced, hydrated, user?.id]);

  const cart = useMemo<CartCtx>(() => {
    const server = synced ? remoteCart.data?.lines ?? [] : [];
    // Signed in, only custom hampers are still device-only.
    const all = synced ? [...server.map(fromServer), ...lines.filter(l => l.custom)] : lines;
    const change = (op: CartOp, guess: (ls: ServerLine[]) => ServerLine[]) => { remoteCart.run(() => cartApi.send(op), d => ({ ...d, lines: guess(d.lines) })); };
    const savedLine = (key: string) => server.find(l => lineKey(l.slug, l.variantId) === key);
    return {
      lines: all,
      count: all.reduce((n, l) => n + l.qty, 0),
      total: all.reduce((n, l) => n + (l.soldOut ? 0 : (l.price ?? 0) * l.qty), 0),
      loading: remoteCart.loading, error: remoteCart.error, retry: remoteCart.refresh,
      add: (c, qty = 1, o) => {
        const variantId = o?.variantId ?? '';
        const moq = Math.max(1, o?.minOrderQty ?? c.minOrderQty ?? 1);
        if (synced && !o?.custom) {
          const existing = server.find(l => l.slug === c.slug && l.variantId === variantId);
          const nextQty = existing ? clamp(existing.qty + 1, moq) : moq;
          const line: ServerLine = { slug: c.slug, variantId, name: c.name, brand: c.brand, image: c.image?.url ?? null, qty: moq, minOrderQty: moq, path: c.path, hamper: false, variant: o?.variant ?? null, parts: [], price: o?.price ?? c.price, soldOut: false };
          change({ op: 'add', slug: c.slug, variantId }, ls => ls.some(l => sameLine(l, line))
            ? ls.map(l => sameLine(l, line) ? { ...l, qty: nextQty } : l) : [...ls, line]);
          return;
        }
        setLines(ls => {
          const key = o?.custom ? `custom-${uid()}` : lineKey(c.slug, variantId);
          const hit = ls.find(l => l.key === key);
          if (hit) return ls.map(l => l.key === key ? { ...l, qty: clamp(l.qty + qty, l.minOrderQty ?? moq) } : l);
          return [...ls, { key, slug: c.slug, variantId, name: c.name, brand: c.brand, price: o?.price ?? c.price, image: c.image?.url ?? null, qty: clamp(qty, moq), minOrderQty: moq, variant: o?.variant, custom: o?.custom }];
        });
      },
      setQty: (key, qty) => {
        const l = savedLine(key);
        const local = lines.find(x => x.key === key);
        const moq = l?.minOrderQty ?? local?.minOrderQty ?? 1;
        if (qty < moq) {
          if (l) change({ op: 'remove', slug: l.slug, variantId: l.variantId }, ls => ls.filter(x => !sameLine(x, l)));
          else setLines(ls => ls.filter(x => x.key !== key));
          return;
        }
        const next = clamp(qty, moq);
        if (l) change({ op: 'qty', slug: l.slug, variantId: l.variantId, qty: next }, ls => ls.map(x => sameLine(x, l) ? { ...x, qty: next } : x));
        else setLines(ls => ls.map(x => x.key === key ? { ...x, qty: next } : x));
      },
      remove: key => {
        const l = savedLine(key);
        if (l) change({ op: 'remove', slug: l.slug, variantId: l.variantId }, ls => ls.filter(x => !sameLine(x, l)));
        else setLines(ls => ls.filter(x => x.key !== key));
      },
      clear: () => { setLines([]); if (synced) change({ op: 'clear' }, () => []); },
    };
  }, [synced, lines, remoteCart.data, remoteCart.loading, remoteCart.error, remoteCart.run, remoteCart.refresh]);

  const wish = useMemo<Wish>(() => {
    const items = synced ? remoteWish.data?.items ?? [] : undefined;
    const list = items ? items.map(i => i.slug) : slugs;
    return {
      slugs: list, items, has: s => list.includes(s),
      loading: remoteWish.loading, error: remoteWish.error, retry: remoteWish.refresh,
      toggle: (slug, card) => {
        if (!synced) { setSlugs(a => a.includes(slug) ? a.filter(x => x !== slug) : [...a, slug]); return; }
        // Without the list we can't tell whether this adds or removes.
        if (!remoteWish.data) return;
        remoteWish.run(() => wishApi.send({ op: 'toggle', slug }), d => ({
          items: d.items.some(i => i.slug === slug) ? d.items.filter(i => i.slug !== slug) : card ? [...d.items, card] : d.items,
        }));
      },
    };
  }, [synced, slugs, remoteWish.data, remoteWish.loading, remoteWish.error, remoteWish.run, remoteWish.refresh]);

  const dataCtx = useMemo<DataCtx>(() => ({
    ...data, unread: data.notices.filter(n => !n.read).length,
    addAddress: a => { const full = { ...a, id: uid() }; setData(d => ({ ...d, addresses: [...d.addresses, full] })); return full; },
    removeAddress: id => setData(d => ({ ...d, addresses: d.addresses.filter(a => a.id !== id) })),
    placeOrder: o => {
      const order: Order = { ...o, id: `TGC${Date.now().toString().slice(-6)}`, createdAt: Date.now(), status: 'confirmed' };
      setData(d => ({ ...d, orders: [order, ...d.orders], notices: [{ id: uid(), at: Date.now(), title: `Order ${order.id} confirmed`, body: 'Your makers have been notified and will start packing.', read: false, href: `/order/${order.id}` }, ...d.notices] }));
      return order;
    },
    cancelOrder: id => setData(d => ({ ...d, orders: d.orders.map(o => o.id === id && o.status === 'confirmed' ? { ...o, status: 'cancelled' } : o) })),
    markRead: id => setData(d => ({ ...d, notices: d.notices.map(n => !id || n.id === id ? { ...n, read: true } : n) })),
    trackHamper: p => setData(d => ({ ...d, pendingHamper: p })),
    finishHamper: notice => setData(d => ({
      ...d, pendingHamper: null,
      notices: notice && !d.notices.some(n => n.id === notice.id) ? [{ ...notice, at: Date.now(), read: false }, ...d.notices] : d.notices,
    })),
    // The server first: if it fails, nothing on the phone is cleared and the user is told.
    deleteAccount: async () => { await authApi.deleteAccount(); setData(EMPTY); setLines([]); setSlugs([]); await signOut(); await AsyncStorage.multiRemove([CART_KEY, WISH_KEY, DATA_KEY, USER_KEY]); },
  }), [data, signOut]);

  return <Auth.Provider value={{ user, loading, signIn, signOut, updateUser }}><DataC.Provider value={dataCtx}><Cart.Provider value={cart}><WishC.Provider value={wish}>{children}</WishC.Provider></Cart.Provider></DataC.Provider></Auth.Provider>;
}
