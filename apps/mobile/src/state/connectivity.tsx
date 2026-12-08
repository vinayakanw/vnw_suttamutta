import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { api } from '../lib/api';

// We measure *reachability of our API*, not "is Wi-Fi on". That is the thing the user actually cares about,
// and it needs no native module. While offline we probe /healthz every few seconds and flip back instantly.
interface Ctx {
  online: boolean;
  /** Increments every time connectivity is regained: feeds listen to this to fetch what they missed. */
  onlineTick: number;
  /** True for a few seconds after reconnecting (drives the "Back online" banner). */
  justReconnected: boolean;
  report: (ok: boolean) => void;
  check: () => Promise<boolean>;
}
const ConnCtx = createContext<Ctx | null>(null);
const PROBE_MS = 8000;

export function ConnectivityProvider({ children, initialOnline = true }: { children: React.ReactNode; initialOnline?: boolean }) {
  const [online, setOnline] = useState(initialOnline);
  const [onlineTick, setTick] = useState(0);
  const [justReconnected, setJust] = useState(false);
  const onlineRef = useRef(initialOnline);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const report = useCallback((ok: boolean) => {
    if (ok === onlineRef.current) return;
    onlineRef.current = ok;
    setOnline(ok);
    if (ok) {
      setTick((t) => t + 1);
      setJust(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setJust(false), 4000);
    }
  }, []);

  const check = useCallback(async () => {
    try { await api.ping(); report(true); return true; } catch { report(false); return false; }
  }, [report]);

  // While offline, keep probing.
  useEffect(() => {
    if (online) return;
    const id = setInterval(check, PROBE_MS);
    return () => clearInterval(id);
  }, [online, check]);

  // Probe when the app returns to the foreground / the browser fires online/offline.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    let off = () => {};
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const on = () => check(); const out = () => report(false);
      window.addEventListener('online', on); window.addEventListener('offline', out);
      off = () => { window.removeEventListener('online', on); window.removeEventListener('offline', out); };
    }
    return () => { sub.remove(); off(); if (timer.current) clearTimeout(timer.current); };
  }, [check, report]);

  const value = useMemo(() => ({ online, onlineTick, justReconnected, report, check }), [online, onlineTick, justReconnected, report, check]);
  return <ConnCtx.Provider value={value}>{children}</ConnCtx.Provider>;
}

export function useConnectivity(): Ctx {
  const c = useContext(ConnCtx);
  if (!c) throw new Error('useConnectivity must be used inside <ConnectivityProvider>');
  return c;
}
