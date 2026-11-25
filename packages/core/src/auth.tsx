import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { setUnauthorizedHandler } from './http';
import { storeApi } from './storeApi';
import { getToken, setToken } from './storage';
import { queryClient, clearPersistedCache } from './query';
import type { User } from './types';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setSession: (token: string, user: User) => Promise<void>;
  refreshUser: () => Promise<void>;
}
const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const clear = useCallback(async () => {
    await setToken(null);
    queryClient.clear();
    await clearPersistedCache();
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { void clear(); });
    (async () => {
      try {
        if (await getToken()) setUser(await storeApi.me());
      } catch (e: any) {
        // 401 is handled by the handler above; on a network failure keep the token and show login
        if (e?.status === 401) await clear();
      } finally {
        setLoading(false);
      }
    })();
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await storeApi.login(email.trim(), password);
    await setToken(res.token);
    queryClient.clear();
    setUser(res.user);
  }, []);

  const setSession = useCallback(async (token: string, u: User) => {
    await setToken(token);
    queryClient.clear();
    setUser(u);
  }, []);

  const refreshUser = useCallback(async () => { setUser(await storeApi.me()); }, []);

  const logout = useCallback(async () => {
    try { await storeApi.logout(); } catch { /* token is dropped locally either way */ }
    await clear();
  }, [clear]);

  const value = useMemo(() => ({ user, loading, login, logout, setSession, refreshUser }), [user, loading, login, logout, setSession, refreshUser]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
