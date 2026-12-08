# Offline-first & real-time

## Goals

1. The app opens with locally available content, with or without a connection.
2. When online, the app checks for updates every 30 seconds while active.
   Publisher and network delays mean this is not a delivery-time guarantee.
3. New stories do not reorder the visible feed while someone is reading.
4. When the connection returns, the app catches up automatically.
5. The UI indicates when data is offline or stale.

## On-device storage

`AsyncStorage`, key `sm:v1:feed:<district>|<scope>|<lang>` → `{ items: Story[], syncAt }`.
The feed keeps up to 300 stories no older than 7 days (`lib/merge.ts`).
Saved stories are stored separately as snapshots without an application-level
expiry. Filters run locally where possible.

## Sync algorithm (`FeedProvider`)

| Event | Behaviour |
|---|---|
| Scope / district / language changes | Load saved copy → sync |
| Every 30 s while online & foreground | `GET /feed/updates?since=<newest we have>`; fetch the feed when new stories are reported |
| Pull-to-refresh | Sync and apply the result |
| App returns to foreground after a sync interval | Sync without reordering visible stories |
| Connectivity regained (`onlineTick`) | Sync and surface missed stories |
| `apply:false` | Update visible stories in place; new stories wait behind the "new stories" control |
| Any failure | Keep what is available; show a hard error only when there is nothing to display |

## Connectivity

`ConnectivityProvider` measures reachability of our API (`GET /healthz`),
not whether Wi-Fi is enabled. While offline it probes periodically and on app
foreground; on web it also listens to `online`/`offline`.

## Tests

`apps/mobile/__tests__/merge.test.ts` covers merge, dedupe, expiry, caps, and
filtering. See the development guide for test commands.
