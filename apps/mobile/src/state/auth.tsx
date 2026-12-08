import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { User } from '../types';
import { api, NetworkError } from '../lib/api';
import { getToken, readJson, setToken, writeJson } from '../lib/storage';
import { useSettings } from './settings';

interface Ctx {
  user: User | null;
  token: string | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}
const AuthCtx = createContext<Ctx | null>(null);

/** Accounts are optional: the whole app works as a guest. Signing in only syncs district + language. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const settings = useSettings();
  const [user, setUser] = useState<User | null>(null);
  const [token, setTok] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const adopt = useCallback((u: User) => {
    setUser(u); writeJson('user', u);
    settings.update({ language: u.language, ...(u.districtId ? { district: u.districtId, scope: 'district' as const, onboarded: true } : {}) });
  }, [settings]);

  useEffect(() => {
    (async () => {
      const t = await getToken();
      if (t) {
        setTok(t);
        setUser(await readJson<User | null>('user', null)); // instant, works offline
        try { setUser((await api.me(t)).user); }
        catch (e) { if (!(e instanceof NetworkError)) { await setToken(null); setTok(null); setUser(null); } } // expired/invalid token
      }
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = useCallback(async (r: { token: string; user: User }) => { await setToken(r.token); setTok(r.token); adopt(r.user); }, [adopt]);
  const login = useCallback(async (email: string, password: string) => finish(await api.login(email, password)), [finish]);
  const signup = useCallback(async (name: string, email: string, password: string) =>
    finish(await api.signup({ name, email, password, districtId: settings.district, language: settings.language })), [finish, settings.district, settings.language]);
  const logout = useCallback(async () => { await setToken(null); setTok(null); setUser(null); await writeJson('user', null); }, []);

  const value = useMemo(() => ({ user, token, ready, login, signup, logout }), [user, token, ready, login, signup, logout]);
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth(): Ctx {
  const c = useContext(AuthCtx);
  if (!c) throw new Error('useAuth must be used inside <AuthProvider>');
  return c;
}
