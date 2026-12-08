# ADR 0004: Region data as versioned JSON
**Status:** accepted
**Context:** District accuracy depends on names, aliases and towns, which change (e.g. Ramanagara → Bengaluru South in 2025) and are best fixed by locals.
**Decision:** Keep places in `data/regions/*.json`, validated in CI, synced to the app bundle. Matching rules live in code; facts live in data.
**Consequences:** + non-programmers can contribute via PR; + offline picker. − A sync step; town lists need ongoing community review.
