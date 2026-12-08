# Performance and real-time budgets

Measured by the automated tests
(`apps/api/test/performance.test.js`, `realtime.test.js`). Test timings vary
by environment and are not production latency guarantees.

| What | Measured | Budget |
|---|---|---|
| Parse a 300-item feed (180 KB) | ~20-30 ms | 400 ms |
| Cluster 400 stories | ~30-55 ms | 1.5 s |
| Cold feed request (fetch + parse + classify + geo-tag + cluster) | ~0.5 s | n/a (upstream bound) |
| Warm feed request (from cache, gzip) | ~2.5 ms average | 40 ms |
| 50 concurrent warm requests | ~0.2 s total | 3 s |
| Story published upstream → visible to a polling client (1 s cache in the test) | ~1 s | cache TTL + 1.5 s |

## End-to-end freshness

The app checks for updates every 30 seconds while active and connected.
District feed pools default to a 60-second cache interval. Publisher feed
latency and network availability are additional factors, so these intervals
do not establish a worst-case delivery time.

Tune with `FEED_TTL_SEC` (lower values increase requests to publishers).
Requests are coalesced, conditional (ETag / Last-Modified), and subject to
per-source circuit-breaker backoff.

## Why the app feels fast

Saved stories can render from local storage; filters run on-device; the feed
is a virtualized list; photos load lazily and can be disabled with Data Saver.
