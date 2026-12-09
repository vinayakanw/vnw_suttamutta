import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '../types';
import { api, NetworkError } from '../lib/api';
import { getToken, readJson, setToken, writeJson } from '../lib/storage';
import { useConnectivity } from './connectivity';
import { useSettings } from './settings';

interface Ctx {
  user: User | null;
  token: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
}
const AuthCtx = createContext<Ctx | null>(null);

/** Accounts are optional: the whole app works as a guest. Signing in only syncs district + language. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const settings = useSettings();
  const { online } = useConnectivity();
  const [user, setUser] = useState<User | null>(null);
  const [token, setTok] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const syncedRef = useRef<{ districtId: string | null; language: 'en' | 'kn' } | null>(null);

  const adopt = useCallback((u: User) => {
    syncedRef.current = { districtId: u.districtId, language: u.language };
    setUser(u); writeJson('user', u);
    settings.update({ language: u.language, ...(u.districtId ? { district: u.districtId, scope: 'district' as const, onboarded: true } : {}) });
  }, [settings]);

  useEffect(() => {
    (async () => {
      const t = await getToken();
      if (t) {
        setTok(t);
        const cached = await readJson<User | null>('user', null);
        if (cached) { syncedRef.current = { districtId: cached.districtId, language: cached.language }; setUser(cached); }
        try { adopt((await api.me(t)).user); }
        catch (e) { if (!(e instanceof NetworkError)) { await setToken(null); setTok(null); setUser(null); syncedRef.current = null; } } // expired/invalid token
      }
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep signed-in user's district and language synced to the server when changed locally.
  useEffect(() => {
    if (!ready || !token || !user || !online || !settings.ready) return;
    const prev = syncedRef.current;
    if (prev && prev.districtId === settings.district && prev.language === settings.language) return;
    syncedRef.current = { districtId: settings.district, language: settings.language };
    api.patchMe(token, { districtId: settings.district, language: settings.language })
      .then((r) => { setUser(r.user); writeJson('user', r.user); })
      .catch(() => { /* offline or transient error: retry next change/session */ });
  }, [ready, token, user, online, settings.ready, settings.district, settings.language]);

  const finish = useCallback(async (r: { token: string; user: User }) => { await setToken(r.token); setTok(r.token); adopt(r.user); }, [adopt]);
  const login = useCallback(async (email: string, password: string) => finish(await api.login(email, password)), [finish]);
  const signup = useCallback(async (name: string, email: string, password: string) =>
    finish(await api.signup({ name, email, password, districtId: settings.district, language: settings.language })), [finish, settings.district, settings.language]);
  const logout = useCallback(async () => { syncedRef.current = null; await setToken(null); setTok(null); setUser(null); await writeJson('user', null); }, []);
  const deleteAccount = useCallback(async () => {
    if (token) await api.deleteMe(token);
    await logout();
  }, [token, logout]);

  const value = useMemo(() => ({ user, token, ready, login, signup, logout, deleteAccount }), [user, token, ready, login, signup, logout, deleteAccount]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): Ctx {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('useAuth must be used inside <AuthProvider>');
  return c;
}
