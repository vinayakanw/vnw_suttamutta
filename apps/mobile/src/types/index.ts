// Types mirror the API contract documented in docs/api.md.
export type Lang = 'en' | 'kn';
export type LangFilter = Lang | 'all';
export type Scope = 'district' | 'nearby' | 'state' | 'india';
export type SortMode = 'latest' | 'top';
export type ThemeMode = 'system' | 'light' | 'dark';

export type CategoryId =
  | 'civic' | 'weather' | 'politics' | 'crime' | 'agri' | 'education'
  | 'business' | 'sports' | 'cinema' | 'tech' | 'health';

export interface CoverageSource { name: string; url: string; title: string; publishedAt: string | null }

/** A playable video the publisher attached to the story (direct https file, or a YouTube id). */
export interface StoryVideo { type: 'file' | 'youtube'; url: string; id?: string }

export interface Story {
  id: string;
  title: string;
  summary: string | null;
  url: string;
  image: string | null;
  video?: StoryVideo | null;
  publishedAt: string;
  source: { id: string; name: string; url: string | null };
  language: Lang;
  category: CategoryId | 'general';
  geo: { level: 'district' | 'state' | 'other'; districtIds: string[]; matchedOn: { districtId: string; term: string; kind: string }[] };
  coverage: { count: number; firstReportedAt: string; sources: CoverageSource[] };
}

export interface FeedResponse {
  status: 'ok' | 'stale' | 'degraded';
  fetchedAt: string;
  generatedAt: string;
  total: number;
  offset: number;
  nextOffset: number | null;
  sources: { ok: number; failed: number };
  items: Story[];
}

export interface UpdatesResponse { newCount: number; latestPublishedAt: string | null; fetchedAt: string; status: string }

export interface Town { name: string; nameKn?: string; ambiguous?: boolean }
export interface District {
  id: string; name: string; nameKn: string; division: string;
  headquarters: { name: string; nameKn: string };
}
export interface Division { id: string; name: string; nameKn: string }

export interface User { id: string; name: string; email: string; districtId: string | null; language: Lang; createdAt: string | null }

export interface Filters {
  category: CategoryId | null;
  windowHours: number;
  sources: string[];
  sort: SortMode;
  lang: LangFilter;
}

export interface SourceHealth { id: string; name: string; kind: 'google' | 'direct'; lang: Lang; ok: boolean | null; lastOkAt: string | null; lastError: string | null; lastItems: number }

/** What the reader wants to be alerted about. Empty `categories` means "all topics". */
export interface NotificationPrefs {
  enabled: boolean;
  categories: CategoryId[];
  /** Only alert for widely reported stories (3+ outlets). */
  breakingOnly: boolean;
  haptic: boolean;
  /** Silence alerts between 22:00 and 07:00 (device local time). */
  quietHours: boolean;
  /** Also receive OS notifications when the app is closed (needs the optional push module). */
  push: boolean;
}
