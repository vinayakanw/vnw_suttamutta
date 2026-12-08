# ADR 0003: Offline-first feed with a "new stories" pill
**Status:** accepted
**Context:** Many users have intermittent mobile data. Instagram-like feeds that reshuffle on refresh are disorienting.
**Decision:** Store stories on-device; render the saved copy first; sync in the background; park new stories behind a pill; detect reconnection by probing our API; filter client-side.
**Consequences:** + instant, works offline, no scroll-jumps, honest freshness. − Duplicated filter logic (server and client) which must stay behaviourally aligned; cache size/age caps needed.
