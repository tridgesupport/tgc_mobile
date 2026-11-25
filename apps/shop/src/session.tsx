import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authApi, loadToken, setToken, LIVE, User, Card } from './api';

type AuthCtx = { user: User | null; loading: boolean; signIn: (t: string, u: User) => Promise<void>; signOut: () => Promise<void>; updateUser: (p: Partial<User>) => void };
const Auth = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Auth);

export type CartLine = { key: string; slug: string; name: string; brand: string; price: number | null; image: string | null; qty: number; variant?: string; custom?: string[] };
export const MAX_QTY = 5;
type CartCtx = {
  lines: CartLine[]; count: number; total: number;
  add: (c: Card, qty?: number, opts?: { variant?: string; price?: number; custom?: string[] }) => void;
  setQty: (key: string, qty: number) => void; remove: (key: string) => void; clear: () => void;
};
const Cart = createContext<CartCtx>(null!);
export const useCart = () => useContext(Cart);
type Wish = { slugs: string[]; toggle: (slug: string) => void; has: (slug: string) => boolean };
const WishC = createContext<Wish>(null!);
export const useWishlist = () => useContext(WishC);

// ---- orders, addresses, notifications, bespoke (device-local in demo mode) ----
export type Address = { id: string; name: string; phone: string; line1: string; city: string; state: string; pin: string };
export type OrderStatus = 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
export type Order = {
  id: string; createdAt: number; status: OrderStatus; lines: CartLine[]; subtotal: number; delivery: number; total: number;
  address: Address; giftMessage?: string; payment: string; paymentId: string; tracking?: string;
};
export type Notice = { id: string; at: number; title: string; body: string; read: boolean; href?: string };
export type Bespoke = { id: string; at: number; product?: string; brief: string; budget: string; status: 'sent' | 'quoted'; reply?: string };
type Data = { orders: Order[]; addresses: Address[]; notices: Notice[]; bespoke: Bespoke[] };
type DataCtx = Data & {
  addAddress: (a: Omit<Address, 'id'>) => Address; removeAddress: (id: string) => void;
  placeOrder: (o: Omit<Order, 'id' | 'createdAt' | 'status'>) => Order; cancelOrder: (id: string) => void;
  markRead: (id?: string) => void; unread: number; addBespoke: (b: Omit<Bespoke, 'id' | 'at' | 'status'>) => void;
  deleteAccount: () => Promise<void>;
};
const DataC = createContext<DataCtx>(null!);
export const useData = () => useContext(DataC);
const EMPTY: Data = { orders: [], addresses: [], notices: [], bespoke: [] };

const CART_KEY = 'tgc_shop_cart', WISH_KEY = 'tgc_shop_wish', DATA_KEY = 'tgc_shop_data', USER_KEY = 'tgc_shop_user';
const uid = () => Math.random().toString(36).slice(2, 8).toUpperCase();

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [lines, setLines] = useState<CartLine[]>([]);
  const [slugs, setSlugs] = useState<string[]>([]);
  const [data, setData] = useState<Data>(EMPTY);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    (async () => {
      const [c, w, d, u] = await Promise.all([AsyncStorage.getItem(CART_KEY), AsyncStorage.getItem(WISH_KEY), AsyncStorage.getItem(DATA_KEY), AsyncStorage.getItem(USER_KEY)]);
      if (c) setLines(JSON.parse(c).map((l: CartLine) => ({ ...l, key: l.key ?? l.slug })));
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
    setData(d => d.notices.length ? d : { ...d, notices: [{ id: uid(), at: Date.now(), title: 'Welcome to The Gift Collective', body: 'Free delivery on orders above ₹3,000.', read: false }] });
  }, []);
  const signOut = useCallback(async () => { try { await authApi.logout(); } catch { /* token may be gone */ } await setToken(null).catch(() => {}); await AsyncStorage.removeItem(USER_KEY); setUser(null); }, []);
  const updateUser = useCallback((p: Partial<User>) => setUser(u => { if (!u) return u; const n = { ...u, ...p }; AsyncStorage.setItem(USER_KEY, JSON.stringify(n)); return n; }), []);

  const cart = useMemo<CartCtx>(() => ({
    lines, count: lines.reduce((n, l) => n + l.qty, 0), total: lines.reduce((n, l) => n + (l.price ?? 0) * l.qty, 0),
    add: (c, qty = 1, o) => setLines(ls => {
      const key = o?.custom ? `custom-${uid()}` : o?.variant ? `${c.slug}|${o.variant}` : c.slug;
      const hit = ls.find(l => l.key === key);
      if (hit) return ls.map(l => l.key === key ? { ...l, qty: Math.min(MAX_QTY, l.qty + qty) } : l);
      return [...ls, { key, slug: c.slug, name: c.name, brand: c.brand, price: o?.price ?? c.price, image: c.image?.url ?? null, qty, variant: o?.variant, custom: o?.custom }];
    }),
    setQty: (key, qty) => setLines(ls => ls.map(l => l.key === key ? { ...l, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : l)),
    remove: key => setLines(ls => ls.filter(l => l.key !== key)),
    clear: () => setLines([]),
  }), [lines]);
  const wish = useMemo<Wish>(() => ({ slugs, has: s => slugs.includes(s), toggle: s => setSlugs(a => a.includes(s) ? a.filter(x => x !== s) : [...a, s]) }), [slugs]);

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
    addBespoke: b => setData(d => ({ ...d, bespoke: [{ ...b, id: uid(), at: Date.now(), status: 'sent' }, ...d.bespoke], notices: [{ id: uid(), at: Date.now(), title: 'Bespoke request sent', body: 'A maker will reply within two working days.', read: false }, ...d.notices] })),
    deleteAccount: async () => { setData(EMPTY); setLines([]); setSlugs([]); await signOut(); await AsyncStorage.multiRemove([CART_KEY, WISH_KEY, DATA_KEY, USER_KEY]); },
  }), [data, signOut]);

  return <Auth.Provider value={{ user, loading, signIn, signOut, updateUser }}><DataC.Provider value={dataCtx}><Cart.Provider value={cart}><WishC.Provider value={wish}>{children}</WishC.Provider></Cart.Provider></DataC.Provider></Auth.Provider>;
}
