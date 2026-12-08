# ADR 0002: Dependency-free API core
**Status:** accepted
**Context:** The v0 API used Express, CORS, dotenv and Mongoose for a small surface. Cold starts matter on free hosting, and dependencies are attack surface and upgrade burden.
**Decision:** Use Node's built-ins (`http`, `crypto`, `fetch`, `zlib`, `node:test`) with a ~100-line router. Mongoose is lazy-loaded only when `MONGODB_URI` is set; user storage is behind a small interface (memory | mongo).
**Consequences:** + fast start, real end-to-end tests with no install, tiny audit surface. − We maintain a mini-framework; if routes grow beyond ~30, consider Fastify.
