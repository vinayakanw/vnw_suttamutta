import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Story } from '../types';
import { pickAlert } from '../lib/alerts';
import { haptic } from '../lib/native';
import { syncPush } from '../lib/push';
import { rememberStory } from '../lib/storyCache';
import { useSettings } from './settings';

export interface Banner { story: Story; extra: number; key: number }
interface Ctx { banner: Banner | null; notify: (fresh: Story[]) => void; dismiss: () => void }
const AlertsCtx = createContext<Ctx | null>(null);
const SHOW_MS = 10_000;

/** In-app new-story alerts. The feed calls notify() with stories that just arrived; the user's preferences decide what is shown. */
export function AlertsProvider({ children }: { children: React.ReactNode }) {
  const { notifications, district, language } = useSettings();
  const [banner, setBanner] = useState<Banner | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefs = useRef(notifications); prefs.current = notifications;
  const seq = useRef(0);

  const dismiss = useCallback(() => { if (timer.current) clearTimeout(timer.current); setBanner(null); }, []);

  const notify = useCallback((fresh: Story[]) => {
    fresh.forEach(rememberStory); // so a tap can always open it, even though it is still parked behind the pill
    if (AppState.currentState !== 'active') return;
    const pick = pickAlert(fresh, prefs.current);
    if (!pick) return;
    if (prefs.current.haptic) haptic('success');
    seq.current += 1;
    setBanner({ ...pick, key: seq.current });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setBanner(null), SHOW_MS);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  // Turning alerts off clears anything on screen.
  useEffect(() => { if (!notifications.enabled) dismiss(); }, [notifications.enabled, dismiss]);

  // Keep the server's push preferences in step (no-op unless the optional push provider is installed).
  useEffect(() => { syncPush({ prefs: notifications, districtId: district, language }); }, [notifications, district, language]);

  const value = useMemo(() => ({ banner, notify, dismiss }), [banner, notify, dismiss]);
  return <AlertsCtx.Provider value={value}>{children}</AlertsCtx.Provider>;
}

export function useAlerts(): Ctx {
  const c = useContext(AlertsCtx);
  if (!c) throw new Error('useAlerts must be used inside <AlertsProvider>');
  return c;
}
