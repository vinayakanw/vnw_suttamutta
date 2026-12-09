# Architecture

```
 RSS / YouTube Atom feeds ─┐                                ┌────────────── Mobile app (Expo / React Native) ──────────────┐
 Google News RSS (en/kn) ──┤   ┌──────────── API (Node) ─────┐ │ FeedProvider: on-device store + sync + real-time polling      │
 (district + topic queries)├──▶│ fetch → parse → classify →  │▶│ ConnectivityProvider: probes API reachability                │
                           │   │ geo-tag → cluster → rank    │ │ Library: likes/saved (offline) · Settings · Auth (optional)  │
                           │   │ SWR cache · circuit breakers│ │ Screens: Home · Reels · Explore · Saved · You · Story        │
 MongoDB (optional) ───────┘   └─────────────────────────────┘ └──────────────────────────────────────────────────────────────┘
  accounts & push devices         Optional: summarizer service (Flask)
```

## Repository layout
| Path | Purpose |
|---|---|
| `apps/api` | News API. Dependency-free core (Node ≥ 20); `mongoose` only if `MONGODB_URI` is set |
| `apps/mobile` | Expo / React Native app (expo-router, TypeScript) |
| `services/summarizer` | Optional Flask microservice for AI summaries |
| `data/regions` | Single source of truth for districts, towns, aliases (English + Kannada) |
| `scripts` | Region sync/validation, live source verification, owner setup |
| `docs` | You are here |

## The news engine (`apps/api/src/news`)
1. **Pools.** A *pool* is a set of sources for one scope: `district:<id>`, `state:karnataka`, `india`, per language. Each pool is cached with
   stale-while-revalidate (`lib/cache.js`): fresh ≤ 60 s (district) / 90 s (Karnataka) / 5 min (India); served instantly while stale for up to 20 min and refreshed in the background;
   if refresh fails the last good data is served and labelled stale. Concurrent identical requests share one fetch. A warm-up timer refreshes recently used pools.
2. **Sources.** Google News RSS gives district- and town-level queries in English and Kannada; direct publisher feeds (`sources.js`), including official YouTube channel Atom feeds for video reels, add richer text, images, and videos.
   Per-source health and a circuit breaker back off from failing feeds (3 failures → 5 min, doubling to 30 min). Conditional GET (ETag / Last-Modified) saves bandwidth.
3. **Normalise.** Parse tolerant RSS/Atom, decode entities, validate dates, drop invalid items, never invent fields.
4. **Classify** (keyword rules, EN + KN) and **geo-tag** (`regions.js`: district/town/alias matching with longest-match-wins and ambiguity guards).
5. **Cluster** near-duplicate headlines (token Jaccard / overlap within 36 h) into one story with a cross-check list.
6. **Filter & rank.** Scope (`district` / `nearby` / `state` / `india`), time window, category, source, search; sort `latest` or `top` (coverage + locality + recency).
7. **Serve** `/api/v1/feed` (with ETag) and `/api/v1/feed/updates` (a cheap "anything newer than X?" probe).

## The app's offline-first data flow (`apps/mobile/src/state/feed.tsx`)
See [offline-first.md](offline-first.md). In one line: *show the device's saved copy instantly, sync in the background, park new stories behind a pill, and
re-sync automatically when connectivity returns.*

## Key design decisions
Recorded as ADRs in [`adr/`](adr/): [0001](adr/0001-aggregate-not-scrape.md) aggregate feeds, don't scrape ·
[0002](adr/0002-dependency-free-api-core.md) dependency-free API core · [0003](adr/0003-offline-first-feed.md) offline-first feed ·
[0004](adr/0004-region-data-as-json.md) region data as JSON.
