import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Story } from '../types';
import { readJson, writeJson } from '../lib/storage';

interface Persisted { liked: string[]; saved: Story[]; ringSeenAt: Record<string, number> }
const EMPTY: Persisted = { liked: [], saved: [], ringSeenAt: {} };

interface Ctx {
  isLiked: (id: string) => boolean;
  isSaved: (id: string) => boolean;
  toggleLike: (id: string) => void;
  toggleSave: (story: Story) => void;
  saved: Story[];
  ringSeenAt: Record<string, number>;
  markRingSeen: (key: string) => void;
}
const LibraryCtx = createContext<Ctx | null>(null);

/** Likes, saved stories (full snapshots, so they stay readable offline) and "seen" markers for story rings. */
export function LibraryProvider({ children, initial }: { children: React.ReactNode; initial?: Partial<Persisted> }) {
  const [data, setData] = useState<Persisted>({ ...EMPTY, ...initial });
  const ready = useRef(!!initial);

  useEffect(() => {
    if (ready.current) return;
    readJson<Persisted>('library', EMPTY).then((d) => { setData({ ...EMPTY, ...d }); ready.current = true; });
  }, []);
  useEffect(() => { if (ready.current && !initial) writeJson('library', data); }, [data, initial]);

  const toggleLike = useCallback((id: string) => setData((d) => ({ ...d, liked: d.liked.includes(id) ? d.liked.filter((x) => x !== id) : [id, ...d.liked].slice(0, 2000) })), []);
  const toggleSave = useCallback((story: Story) => setData((d) => ({ ...d, saved: d.saved.some((s) => s.id === story.id) ? d.saved.filter((s) => s.id !== story.id) : [story, ...d.saved].slice(0, 500) })), []);
  const markRingSeen = useCallback((key: string) => setData((d) => ({ ...d, ringSeenAt: { ...d.ringSeenAt, [key]: Date.now() } })), []);

  const likedSet = useMemo(() => new Set(data.liked), [data.liked]);
  const savedSet = useMemo(() => new Set(data.saved.map((s) => s.id)), [data.saved]);
  const value = useMemo<Ctx>(() => ({
    isLiked: (id) => likedSet.has(id), isSaved: (id) => savedSet.has(id), toggleLike, toggleSave,
    saved: data.saved, ringSeenAt: data.ringSeenAt, markRingSeen,
  }), [likedSet, savedSet, toggleLike, toggleSave, data.saved, data.ringSeenAt, markRingSeen]);

  return <LibraryCtx.Provider value={value}>{children}</LibraryCtx.Provider>;
}

export function useLibrary(): Ctx {
  const c = useContext(LibraryCtx);
  if (!c) throw new Error('useLibrary must be used inside <LibraryProvider>');
  return c;
}
