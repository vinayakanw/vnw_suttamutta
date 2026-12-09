import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import type { Filters, Lang, NotificationPrefs, Scope, ThemeMode } from '../types';
import { readJson, writeJson } from '../lib/storage';
import { DEFAULT_FILTERS, DEFAULT_NOTIFICATIONS } from '../lib/defaults';
import { translate, type Key } from '../i18n';
import { dark, light, type Palette } from '../theme/tokens';

export interface Settings {
  onboarded: boolean;
  district: string | null;
  language: Lang;
  theme: ThemeMode;
  scope: Scope;
  filters: Filters;
  /** Skip downloading photos (cover art is used instead): for slow or metered mobile data. */
  dataSaver: boolean;
  /** Source ids the user chose to hide. */
  mutedSources: string[];
  notifications: NotificationPrefs;
  /** 0 normal, 1 large, 2 extra large (applies to headlines and article text). */
  textScale: 0 | 1 | 2;
}

export { DEFAULT_FILTERS, DEFAULT_NOTIFICATIONS };
const DEFAULTS: Settings = { onboarded: false, district: null, language: 'en', theme: 'system', scope: 'state', filters: DEFAULT_FILTERS, dataSaver: false, mutedSources: [], notifications: DEFAULT_NOTIFICATIONS, textScale: 0 };

interface Ctx extends Settings {
  ready: boolean;
  update: (patch: Partial<Settings>) => void;
  setFilters: (patch: Partial<Filters>) => void;
  resetFilters: () => void;
  setNotifications: (patch: Partial<NotificationPrefs>) => void;
}
const SettingsCtx = createContext<Ctx | null>(null);

export function SettingsProvider({ children, initial }: { children: React.ReactNode; initial?: Partial<Settings> }) {
  const [state, setState] = useState<Settings>({ ...DEFAULTS, ...initial });
  const [ready, setReady] = useState(!!initial);
  const loaded = useRef(!!initial);

  useEffect(() => {
    if (loaded.current) return;
    readJson<Settings | null>('settings', null).then((s) => {
      if (s) setState({ ...DEFAULTS, ...s, scope: 'state', filters: { ...DEFAULT_FILTERS, ...s.filters }, notifications: { ...DEFAULT_NOTIFICATIONS, ...s.notifications } });
      loaded.current = true; setReady(true);
    });
  }, []);

  useEffect(() => { if (ready && !initial) writeJson('settings', state); }, [state, ready, initial]);

  const update = useCallback((patch: Partial<Settings>) => setState((s) => ({ ...s, ...patch })), []);
  const setFilters = useCallback((patch: Partial<Filters>) => setState((s) => ({ ...s, filters: { ...s.filters, ...patch } })), []);
  const resetFilters = useCallback(() => setState((s) => ({ ...s, filters: DEFAULT_FILTERS })), []);
  const setNotifications = useCallback((patch: Partial<NotificationPrefs>) => setState((s) => ({ ...s, notifications: { ...s.notifications, ...patch } })), []);

  const value = useMemo(() => ({ ...state, ready, update, setFilters, resetFilters, setNotifications }), [state, ready, update, setFilters, resetFilters, setNotifications]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}

export function useSettings(): Ctx {
  const c = useContext(SettingsCtx);
  if (!c) throw new Error('useSettings must be used inside <SettingsProvider>');
  return c;
}

/** Resolved colour palette (honours the manual override, otherwise follows the OS). */
export function useTheme(): Palette {
  const { theme } = useSettings();
  const system = useColorScheme();
  return (theme === 'system' ? system === 'dark' : theme === 'dark') ? dark : light;
}

/** Translator bound to the current UI language. */
export function useT() {
  const { language } = useSettings();
  return useCallback((key: Key, vars?: Record<string, string | number>) => translate(language, key, vars), [language]);
}

/** Scales a font size by the reader's text-size setting. */
export function useFs() {
  const { textScale } = useSettings();
  const m = [1, 1.15, 1.3][textScale] ?? 1;
  return useCallback((n: number) => Math.round(n * m), [m]);
}
