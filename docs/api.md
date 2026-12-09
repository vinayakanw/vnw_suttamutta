# API reference (v1)

Base URL: your deployed API URL.
Errors: `{ "error": { "code", "message" } }`. `204` and `304` responses have
no body. Responses larger than 1 KB may be gzip-compressed when requested.
Rate limit: 120 requests/min/IP (10/min on auth and summarize); `429` includes
`Retry-After`.

## `GET /api/v1/feed`

| Param | Values | Default |
|---|---|---|
| `district` | district id, English/Kannada name, or supported alias (e.g. `belagavi`) | none |
| `scope` | `district` (Local), `nearby` (Region), `state` (Karnataka), `india` (India) | `district` if given, else `state` |
| `lang` | `en`, `kn`, `all` | `all` |
| `category` | `civic weather politics crime agri education business sports cinema tech health` | all |
| `window` | e.g. `24h`, `3d`, `72` (hours); max 7 days | `48h` |
| `sort` | `latest`, `top` | `latest` |
| `sources` | comma-separated source ids | all |
| `q` | text search (≤ 80 chars) | none |
| `limit` / `offset` | ≤ 50 / ≥ 0 | 20 / 0 |

Response: `{ status: "ok"|"degraded"|"stale", fetchedAt, generatedAt, query, total, offset, nextOffset, sources:{ok,failed}, items: Story[] }`.
`status` is `stale` when stale cached data is returned, and `degraded` when
some sources fail. Supports `ETag` / `If-None-Match` (→ `304`).
`503 UPSTREAM_UNAVAILABLE` is returned when no requested feed pool is
available.

**Story**: `{ id, title, summary|null, url, image|null, video|null ({ type: "file"|"youtube", url, id? }), publishedAt, source:{id,name,url|null}, language, category, geo:{level,districtIds,matchedOn}, coverage:{count,firstReportedAt,sources:[{name,url,title,publishedAt|null}]} }`.
Coverage count is context, not verification.

## `GET /api/v1/feed/updates?since=<ISO>` (+ same filters)

`{ newCount, latestPublishedAt, fetchedAt, status }`. The app polls this
endpoint every 30 seconds while active and connected.

## `GET /api/v1/trending` (Must-know / Trending)

Same filters as `/feed` (default `window=24h`), plus `limit` (≤ 20, default
10). Returns `{ status, fetchedAt, items: [{ story, score, reasons }] }`.
Reasons may include `outlets` (3+ outlets), `alert` (weather/safety warning),
`local` (in requested district), and `fresh` (< 1 h). They describe ranking
signals; they do not verify a story.

## `GET /api/v1/stories/:id`

One story from recently composed feeds (used for notification deep links).
`404 STORY_NOT_FOUND` if it is no longer available in the in-memory cache.

## Push devices (optional; `capabilities.push`)

- `PUT /api/v1/devices` `{ token (Expo push token), districtId?, language?, prefs: { categories[], breakingOnly, quietHours, tzOffsetMin } }` → `204`
- `DELETE /api/v1/devices` `{ token }` → `204`. `501` if the server runs without push. Device registrations persist in MongoDB when `MONGODB_URI` is configured.

## Reference data

- `GET /api/v1/regions[?full=1]`: divisions and districts (`full=1` adds towns)
- `GET /api/v1/categories`
- `GET /api/v1/sources`: observed health of each source
- `GET /api/v1/meta`: `{ version, capabilities: { accounts, summarize, aiSummary, push } }`
- `GET /healthz`

## Accounts (optional; require a database in production)

- `POST /api/v1/auth/signup` `{ name, email, password (8–128), districtId?, language? }` → `201 { token, user }`
- `POST /api/v1/auth/login` `{ email, password }` → `{ token, user }`
- `GET /api/v1/me` (Bearer token) · `PATCH /api/v1/me` `{ name?, districtId?, language? }`
- `DELETE /api/v1/me` (Bearer token) → `204` (permanently deletes the authenticated account)

## Summaries

`POST /api/v1/summarize` `{ text (≥ 200 chars) }` → `{ summary, method: "ai"|"extractive", aiGenerated, model, notice }`.
With `SUMMARIZER_URL` set the AI service is tried. If it is unavailable or
returns unusable output, an extractive summary is returned instead.

## Problem reports

`POST /api/v1/reports` `{ type ("bug"|"story"|"source"|"feedback"), message (10–1000 chars), contact?, storyId?, storyTitle?, storySource?, districtId?, language?, appVersion?, platform? }` → `201 { id, createdAt }` (rate-limited at 10/min/IP; persisted in MongoDB when configured).

## Deprecated v0 endpoints

`GET /api/news`, `GET /api/districts`, `GET /api/health`. `/api/news` includes
a `Deprecation` header. No removal release is currently specified.
