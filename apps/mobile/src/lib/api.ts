// API client. Distinguishes "no connectivity" from "server said no": the UI treats them very differently.
import Constants from 'expo-constants';
import type { FeedResponse, UpdatesResponse, Lang, Scope, SortMode, SourceHealth, Story, User } from '../types';

const extraApi = (Constants?.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl;
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || extraApi || 'http://localhost:5000').replace(/\/$/, '');

export class NetworkError extends Error { constructor(m = 'Network unreachable') { super(m); this.name = 'NetworkError'; } }
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); this.name = 'ApiError'; }
}

async function request<T>(path: string, { method = 'GET', body, token, timeoutMs = 15000 }: { method?: string; body?: unknown; token?: string | null; timeoutMs?: number } = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method, signal: ctrl.signal,
      headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { throw new NetworkError(); } finally { clearTimeout(timer); }

  let json: any = null;
  try { json = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new ApiError(res.status, json?.error?.code ?? 'ERROR', json?.error?.message ?? `Request failed (${res.status})`);
  return json as T;
}

export interface FeedQuery { district: string | null; scope: Scope; lang: Lang | 'all'; windowHours?: number; sort?: SortMode; q?: string; limit?: number; offset?: number }

const qs = (q: FeedQuery) => {
  const p = new URLSearchParams();
  if (q.district) p.set('district', q.district);
  p.set('scope', q.scope); p.set('lang', q.lang);
  p.set('window', `${q.windowHours ?? 72}h`); p.set('sort', q.sort ?? 'latest');
  if (q.q) p.set('q', q.q);
  if (q.limit) p.set('limit', String(q.limit));
  if (q.offset) p.set('offset', String(q.offset));
  return p.toString();
};

export const api = {
  feed: (q: FeedQuery) => request<FeedResponse>(`/api/v1/feed?${qs(q)}`, { timeoutMs: 25000 }),
  trending: (district: string | null, lang: Lang | 'all', limit = 8) => {
    const p = new URLSearchParams({ scope: 'state', lang, window: '24h', limit: String(limit) });
    if (district) p.set('district', district);
    return request<{ status: string; fetchedAt: string; items: { story: Story; score: number; reasons: string[] }[] }>(`/api/v1/trending?${p.toString()}`, { timeoutMs: 8000 });
  },
  updates: (q: FeedQuery, since: string) => request<UpdatesResponse>(`/api/v1/feed/updates?${qs({ ...q, limit: undefined, offset: undefined })}&since=${encodeURIComponent(since)}`, { timeoutMs: 8000 }),
  /** Reachability probe used by the connectivity monitor (tiny response, short timeout). */
  ping: () => request<{ status: string }>('/healthz', { timeoutMs: 5000 }),
  meta: () => request<{ capabilities: { accounts: boolean; summarize: boolean } }>('/api/v1/meta', { timeoutMs: 8000 }),
  sources: () => request<{ sources: SourceHealth[] }>('/api/v1/sources', { timeoutMs: 10000 }),
  login: (email: string, password: string) => request<{ token: string; user: User }>('/api/v1/auth/login', { method: 'POST', body: { email, password } }),
  signup: (b: { name: string; email: string; password: string; districtId?: string | null; language?: Lang }) => request<{ token: string; user: User }>('/api/v1/auth/signup', { method: 'POST', body: b }),
  story: (id: string) => request<{ story: Story }>(`/api/v1/stories/${encodeURIComponent(id)}`, { timeoutMs: 10000 }),
  summarize: (text: string) => request<{ summary: string; aiGenerated: boolean; method: string }>('/api/v1/summarize', { method: 'POST', body: { text }, timeoutMs: 12000 }),
  registerDevice: (b: { token: string; districtId: string | null; language: Lang; prefs: { categories: string[]; breakingOnly: boolean; quietHours: boolean; tzOffsetMin: number } }) => request<void>('/api/v1/devices', { method: 'PUT', body: b }),
  unregisterDevice: (token: string) => request<void>('/api/v1/devices', { method: 'DELETE', body: { token } }),
  me: (token: string) => request<{ user: User }>('/api/v1/me', { token }),
  patchMe: (token: string, patch: Partial<Pick<User, 'name' | 'districtId' | 'language'>>) => request<{ user: User }>('/api/v1/me', { method: 'PATCH', token, body: patch }),
  deleteMe: (token: string) => request<void>('/api/v1/me', { method: 'DELETE', token }),
  reportProblem: (b: { type: 'bug' | 'story' | 'source' | 'feedback'; message: string; contact?: string; storyId?: string; storyTitle?: string; storySource?: string; districtId?: string | null; language?: Lang; appVersion?: string; platform?: string }) =>
    request<{ id: string; createdAt: string }>('/api/v1/reports', { method: 'POST', body: b }),
};
