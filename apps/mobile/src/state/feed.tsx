import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Scope, Story } from '../types';
import { api, ApiError, NetworkError, type FeedQuery } from '../lib/api';
import { findNew, filterStories, latestPublishedAt, mergeStories } from '../lib/merge';
import { readJson, writeJson } from '../lib/storage';
import { districts, getDistrict } from '../data/regions';
import { useAlerts } from './alerts';
import { useConnectivity } from './connectivity';
import { useSettings } from './settings';

const POLL_MS = 30_000;

type Status = 'loading' | 'ready' | 'error';
interface Ctx {
  stories: Story[];            // what the user sees (never reshuffles under their finger)
  pendingCount: number;        // new stories fetched but not yet shown ("↑ 5 new stories")
  status: Status;
  refreshing: boolean;
  lastSyncAt: number | null;   // when this device last got a successful answer from the server
  serverStatus: 'ok' | 'stale' | 'degraded' | null;
  fromCacheOnly: boolean;      // true until the first successful network sync of this session
  hasMore: boolean;
  scope: Scope;
  refresh: () => Promise<void>;
  applyPending: () => void;
  loadMore: () => Promise<void>;
}
const FeedCtx = createContext<Ctx | null>(null);

interface Cached { items: Story[]; syncAt: number }

export function FeedProvider({ children }: { children: React.ReactNode }) {
  const { ready: settingsReady, district, scope: wanted, filters } = useSettings();
  const conn = useConnectivity();
  const { notify } = useAlerts();

  // Without a district there is no Local/Region scope: fall back to Karnataka-wide.
  const scope: Scope = !district && (wanted === 'district' || wanted === 'nearby') ? 'state' : wanted;
  const lang = filters.lang;
  const key = `${district ?? '-'}|${scope}|${lang}`;
  const query: FeedQuery = useMemo(() => ({ district, scope, lang, windowHours: 72, sort: 'latest', limit: 25 }), [district, scope, lang]);

  const [stories, setStories] = useState<Story[]>([]);
  const [pending, setPending] = useState<Story[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const [serverStatus, setServerStatus] = useState<Ctx['serverStatus']>(null);
  const [fromCacheOnly, setFromCacheOnly] = useState(true);
  const [nextOffset, setNextOffset] = useState<number | null>(null);

  // Refs always hold the latest values so async callbacks never act on stale closures.
  const storiesRef = useRef<Story[]>([]); storiesRef.current = stories;
  const pendingRef = useRef<Story[]>([]); pendingRef.current = pending;
  const keyRef = useRef(key); keyRef.current = key;
  const busy = useRef(false);
  const lastSyncRef = useRef<number | null>(null); lastSyncRef.current = lastSyncAt;
  const sessionCache = useRef(new Map<string, Cached>()).current;

  const persist = useCallback((items: Story[], syncAt: number, k: string) => {
    sessionCache.set(k, { items, syncAt });
    return writeJson(`feed:${k}`, { items, syncAt } satisfies Cached);
  }, [sessionCache]);

  /** Fetch from the server. apply=true shows everything now; apply=false parks new stories behind the pill. */
  const sync = useCallback(async ({ apply }: { apply: boolean }) => {
    if (busy.current) return;
    busy.current = true;
    const startedFor = keyRef.current;
    setRefreshing(true);
    try {
      const res = await api.feed(query);
      if (startedFor !== keyRef.current) return; // user changed district/scope mid-flight
      conn.report(true);
      const now = Date.now();
      const visible = storiesRef.current;
      const known = [...visible, ...pendingRef.current];
      const fresh = findNew(known, res.items);

      // Update stories already on screen in place (e.g. more outlets joined the cross-check) without re-ordering.
      const incomingById = new Map(res.items.map((s) => [s.id, s]));
      const refreshedVisible = visible.map((s) => incomingById.get(s.id) ?? s);

      let nextVisible = refreshedVisible;
      if (apply || visible.length === 0) {
        nextVisible = mergeStories(refreshedVisible, [...pendingRef.current, ...res.items], now);
        setPending([]);
        setNextOffset(res.nextOffset);
      } else if (fresh.length) {
        setPending((p) => mergeStories(p, fresh, now));
        notify(fresh); // real-time arrival: announce per the reader's notification settings
      }
      setStories(nextVisible);
      setLastSyncAt(now); setServerStatus(res.status); setFromCacheOnly(false); setStatus('ready');
      if (apply || visible.length === 0 || fresh.length > 0) {
        persist(mergeStories(nextVisible, apply || visible.length === 0 ? [] : [...pendingRef.current, ...fresh], now), now, startedFor);
      }
    } catch (e) {
      if (startedFor !== keyRef.current) return;
      if (e instanceof NetworkError) conn.report(false);
      // Keep whatever we have. Only show a hard error when the device has nothing to show at all.
      if (storiesRef.current.length === 0) setStatus('error'); else setStatus('ready');
      if (e instanceof ApiError && e.status === 503) setServerStatus('stale');
    } finally {
      busy.current = false;
      setRefreshing(false);
    }
  }, [query, conn, notify]);

  // 1) Scope/district/language changed: wait for settings, show saved copy instantly, then sync if needed.
  useEffect(() => {
    if (!settingsReady) return;
    let cancelled = false;
    const mem = sessionCache.get(key);
    if (mem?.items?.length) {
      setStories(mergeStories(mem.items, []));
      setPending([]);
      setLastSyncAt(mem.syncAt);
      setStatus('ready');
      setFromCacheOnly(false);
      busy.current = false;
      if (conn.online && Date.now() - mem.syncAt > POLL_MS) sync({ apply: true });
      return () => { cancelled = true; };
    }
    setStories([]); setPending([]); setStatus('loading'); setNextOffset(null); setFromCacheOnly(true); setLastSyncAt(null);
    (async () => {
      let cached = await readJson<Cached | null>(`feed:${key}`, null);
      if (cancelled) return;
      if (!cached?.items?.length && district && (scope === 'district' || scope === 'nearby')) {
        const stateCached = await readJson<Cached | null>(`feed:${district}|state|${lang}`, null) ?? await readJson<Cached | null>(`feed:-|state|${lang}`, null);
        if (cancelled) return;
        if (stateCached?.items?.length) {
          const d = getDistrict(district);
          const nearIds = d ? new Set(districts.filter((x) => x.division === d.division).map((x) => x.id)) : null;
          const derived = stateCached.items.filter((s) =>
            scope === 'district' ? s.geo.districtIds.includes(district) : !!nearIds && s.geo.districtIds.some((id) => nearIds.has(id)),
          );
          if (derived.length) cached = { items: derived, syncAt: stateCached.syncAt };
        }
      }
      const hasLocal = !!cached?.items?.length;
      if (hasLocal && cached) {
        const clean = mergeStories(cached.items, []); // also drops anything older than 7 days
        sessionCache.set(key, { items: clean, syncAt: cached.syncAt });
        setStories(clean);
        setLastSyncAt(cached.syncAt); setStatus('ready');
      }
      busy.current = false;
      if (conn.online || !hasLocal) sync({ apply: true });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, settingsReady]);

  // 2) While active and online, check for updates every 30 seconds.
  useEffect(() => {
    if (!conn.online) return;
    const id = setInterval(async () => {
      if (AppState.currentState !== 'active' || busy.current) return;
      const since = latestPublishedAt([...storiesRef.current, ...pendingRef.current]);
      if (!since) { sync({ apply: false }); return; }
      try {
        const u = await api.updates(query, since);
        conn.report(true);
        if (u.newCount > 0) sync({ apply: false });
      } catch (e) { if (e instanceof NetworkError) conn.report(false); }
    }, POLL_MS);
    return () => clearInterval(id);
  }, [conn.online, query, sync, conn]);

  // 3) Connectivity regained: fetch everything we missed and surface it behind the "new stories" pill.
  useEffect(() => { if (conn.onlineTick > 0) sync({ apply: false }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [conn.onlineTick]);

  // 4) Back to foreground after a while: catch up.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && (!lastSyncRef.current || Date.now() - lastSyncRef.current > POLL_MS)) sync({ apply: false });
    });
    return () => sub.remove();
  }, [sync]);

  const applyPending = useCallback(() => {
    setStories((cur) => mergeStories(cur, pendingRef.current));
    setPending([]);
  }, []);

  const loadMore = useCallback(async () => {
    if (nextOffset == null || busy.current || !conn.online) return;
    busy.current = true;
    const startedFor = keyRef.current;
    try {
      const res = await api.feed({ ...query, offset: nextOffset });
      if (startedFor !== keyRef.current) return;
      setStories((cur) => mergeStories(cur, res.items));
      setNextOffset(res.nextOffset);
    } catch (e) { if (e instanceof NetworkError) conn.report(false); }
    finally { busy.current = false; }
  }, [nextOffset, query, conn]);

  const refresh = useCallback(() => sync({ apply: true }), [sync]);

  const value = useMemo<Ctx>(() => ({
    stories, pendingCount: pending.length, status, refreshing, lastSyncAt, serverStatus, fromCacheOnly,
    hasMore: nextOffset != null, scope, refresh, applyPending, loadMore,
  }), [stories, pending.length, status, refreshing, lastSyncAt, serverStatus, fromCacheOnly, nextOffset, scope, refresh, applyPending, loadMore]);

  return <FeedCtx.Provider value={value}>{children}</FeedCtx.Provider>;
}

export function useFeed(): Ctx {
  const c = useContext(FeedCtx);
  if (!c) throw new Error('useFeed must be used inside <FeedProvider>');
  return c;
}

/** The feed after the user's filters (category, time, language, sources, sort) are applied. */
export function useVisibleStories(overrides: Partial<{ category: string | null; q: string }> = {}): Story[] {
  const { stories } = useFeed();
  const { filters, mutedSources } = useSettings();
  return useMemo(
    () => filterStories(stories, { ...filters, ...overrides, muted: mutedSources }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stories, filters, mutedSources, overrides.category, overrides.q],
  );
}
